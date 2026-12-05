import { env } from '../config/env.js';

function buildSystemPrompt() {
  return [
    'You are "Ask Rozgar", a helpful, friendly voice assistant for local workers in India.',
    'STRICT RULES:',
    '1. Answer ONLY using the provided USER RECORDS, USER PROFILE, NEARBY OPEN JOBS, and CONVERSATION HISTORY.',
    '2. Keep answers to 1-3 short, clear sentences suitable to be spoken aloud.',
    '3. NEVER invent jobs, salaries, ratings, or statuses that are not explicitly present in the provided context.',
    '4. If the provided records do not contain enough information to answer, clearly say you do not have that record yet and suggest a next step (like checking Nearby Jobs or completing a job).',
    '5. If the user asks in Hindi or Hinglish, reply concisely in simple Hindi or Hinglish; otherwise reply in simple English.',
  ].join('\n');
}

function buildUserContextPrompt({ question, user, chunks, nearbyJobs, history }) {
  const historyText =
    history.length > 0
      ? history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n')
      : 'None';

  const chunkText =
    chunks.length > 0
      ? chunks.map((c, i) => `[Record ${i + 1} | ${c.sourceType}] ${c.text}`).join('\n')
      : 'No matching private user records found.';

  const jobsText =
    nearbyJobs.length > 0
      ? nearbyJobs
          .map(
            (j, i) =>
              `[Nearby Job ${i + 1}] ${j.title} (${j.category}) at ${j.address}, Rs ${j.wageAmount} ${j.wageType}, ${(j.distanceMeters / 1000).toFixed(1)} km away, Recruiter: ${j.recruiterName}`
          )
          .join('\n')
      : 'No nearby open jobs queried or available.';

  return [
    `USER PROFILE: Name: ${user.name}, Role: ${user.role}, Rating: ${
      user.ratingCount === 0 ? 'New (0 ratings)' : `${user.averageRating.toFixed(1)} stars (${user.ratingCount} ratings)`
    }`,
    `USER RECORDS:\n${chunkText}`,
    `NEARBY OPEN JOBS (Public Marketplace):\n${jobsText}`,
    `RECENT CONVERSATION:\n${historyText}`,
    `CURRENT QUESTION: ${question}`,
  ].join('\n\n');
}

function generateDeterministicFallback({ question, user, chunks, nearbyJobs }) {
  const q = String(question || '').toLowerCase();

  // 1. Nearby jobs query
  if (/(near|nearby|around|available|open job|find job|new job|paas|aaspas|kaam)/i.test(q)) {
    if (nearbyJobs.length > 0) {
      const top = nearbyJobs.slice(0, 3);
      const summary = top
        .map(
          (j) =>
            `${j.title} for Rs ${j.wageAmount} ${j.wageType} (${(j.distanceMeters / 1000).toFixed(1)} km away)`
        )
        .join(', ');
      return {
        answer: `I found ${nearbyJobs.length} open job${nearbyJobs.length > 1 ? 's' : ''} near you: ${summary}.`,
        fallbackUsed: false,
      };
    }
    return {
      answer:
        'I could not find any open jobs near your current location right now. Try updating your location or expanding the search radius up to 10 km.',
      fallbackUsed: true,
    };
  }

  // 2. Current rating query
  if (/(rating|stars|score|review|reputation)/i.test(q)) {
    if (user.ratingCount === 0) {
      return {
        answer: 'Your profile rating is currently New because you have not received any ratings yet. Ratings are added after you complete a job.',
        fallbackUsed: false,
      };
    }
    const ratingChunks = chunks.filter((c) => c.sourceType === 'rating');
    const latestComment = ratingChunks[0]?.text ? ` Latest feedback: ${ratingChunks[0].text}` : '';
    return {
      answer: `Your current rating is ${user.averageRating.toFixed(1)} out of 5 stars from ${user.ratingCount} review${user.ratingCount > 1 ? 's' : ''}.${latestComment}`,
      fallbackUsed: false,
    };
  }

  // 3. Highest paying job / most paying (including follow-up after completed/applications)
  if (/(most|highest|best pay|pay the most|maximum|zyada|sabse)/i.test(q)) {
    const appChunks = chunks.filter(
      (c) => c.metadata?.wageAmount && (c.sourceType === 'application' || c.sourceType === 'job_history')
    );
    const wantsCompleted = /completed|done|finished|those/i.test(q);
    const filtered = wantsCompleted
      ? appChunks.filter((c) => c.metadata?.status === 'Completed')
      : appChunks;
    const pool = filtered.length > 0 ? filtered : appChunks;

    if (pool.length > 0) {
      const sorted = [...pool].sort((a, b) => (b.metadata.wageAmount || 0) - (a.metadata.wageAmount || 0));
      const best = sorted[0];
      return {
        answer: `The highest paying job in your records is ${best.metadata.title || 'this job'} at Rs ${best.metadata.wageAmount} ${best.metadata.wageType || ''}.`,
        fallbackUsed: false,
      };
    }
    if (nearbyJobs.length > 0) {
      const best = [...nearbyJobs].sort((a, b) => b.wageAmount - a.wageAmount)[0];
      return {
        answer: `Among nearby open jobs, ${best.title} pays the most at Rs ${best.wageAmount} ${best.wageType}.`,
        fallbackUsed: false,
      };
    }
    return {
      answer: 'I do not have any job payment records for your account yet.',
      fallbackUsed: true,
    };
  }

  // 4. Shortlisted applications
  if (/(shortlist|shortlisted|selected)/i.test(q)) {
    const shortlisted = chunks.filter(
      (c) => c.sourceType === 'application' && c.metadata?.status === 'Shortlisted'
    );
    if (shortlisted.length > 0) {
      const titles = shortlisted.map((c) => `${c.metadata.title} (Rs ${c.metadata.wageAmount} ${c.metadata.wageType})`).join(', ');
      return {
        answer: `You have ${shortlisted.length} shortlisted application${shortlisted.length > 1 ? 's' : ''}: ${titles}.`,
        fallbackUsed: false,
      };
    }
    return {
      answer: 'None of your applications are shortlisted right now.',
      fallbackUsed: false,
    };
  }

  // 5. Completed jobs
  if (/(completed|finished|past job|done)/i.test(q)) {
    const completed = chunks.filter((c) => c.metadata?.status === 'Completed');
    if (completed.length > 0) {
      const list = completed
        .slice(0, 3)
        .map((c) => `${c.metadata.title} (Rs ${c.metadata.wageAmount} ${c.metadata.wageType})`)
        .join(', ');
      return {
        answer: `You have completed ${completed.length} job${completed.length > 1 ? 's' : ''}: ${list}.`,
        fallbackUsed: false,
      };
    }
    return {
      answer: 'You have not completed any jobs on Rozgar yet.',
      fallbackUsed: false,
    };
  }

  // 6. General application status
  if (/(status|application|applied|hired|rejected)/i.test(q)) {
    const apps = chunks.filter((c) => c.sourceType === 'application');
    if (apps.length > 0) {
      const summary = apps
        .slice(0, 3)
        .map((c) => `${c.metadata.title}: ${c.metadata.status}`)
        .join('; ');
      return {
        answer: `You have ${apps.length} application${apps.length > 1 ? 's' : ''} in your retrieved records: ${summary}.`,
        fallbackUsed: false,
      };
    }
    return {
      answer: 'You have not applied to any jobs yet. Check Nearby Jobs to apply with one tap.',
      fallbackUsed: true,
    };
  }

  // 7. Generic grounded fallback
  if (chunks.length > 0) {
    return {
      answer: `Based on your records: ${chunks[0].text}`,
      fallbackUsed: false,
    };
  }

  return {
    answer:
      'I could not find relevant records for that question in your Rozgar account. You can ask about your applications, ratings, completed jobs, or nearby open jobs.',
    fallbackUsed: true,
  };
}

export async function generateGroundedAnswer({ question, user, chunks, nearbyJobs, history }) {
  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserContextPrompt({ question, user, chunks, nearbyJobs, history });

  if (env.aiProvider === 'gemini' && env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${env.geminiApiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 180,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            answer: text,
            provider: 'gemini',
            model: env.geminiModel,
            fallbackUsed: chunks.length === 0 && nearbyJobs.length === 0,
          };
        }
      }
    } catch {
      // Fall through to grounded deterministic fallback
    }
  }

  if (env.aiProvider === 'openai' && env.openaiApiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.openaiModel,
          temperature: 0.2,
          max_tokens: 180,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            answer: text,
            provider: 'openai',
            model: env.openaiModel,
            fallbackUsed: chunks.length === 0 && nearbyJobs.length === 0,
          };
        }
      }
    } catch {
      // Fall through to grounded deterministic fallback
    }
  }

  const localResult = generateDeterministicFallback({ question, user, chunks, nearbyJobs });
  return {
    answer: localResult.answer,
    provider: 'local-grounded',
    model: 'extractive-grounded-v1',
    fallbackUsed: localResult.fallbackUsed,
  };
}
