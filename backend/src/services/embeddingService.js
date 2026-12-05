import { env } from '../config/env.js';

const LOCAL_DIM = 256;

const SYNONYM_MAP = {
  pay: 'salary wage money earning rupees rs income',
  pays: 'salary wage money earning rupees rs income',
  paid: 'salary wage money earning rupees rs income',
  highest: 'most maximum top best high',
  most: 'highest maximum top best',
  rating: 'stars review feedback score reputation',
  ratings: 'stars review feedback score reputation',
  stars: 'rating review feedback score',
  shortlisted: 'selected shortlist interview status application',
  hired: 'selected working active job status application',
  completed: 'finished done past history work',
  status: 'application applied shortlisted rejected hired completed',
  applications: 'applied job status application',
  near: 'nearby close distance km location',
  nearby: 'near close distance km location',
  cook: 'kitchen food chef dhaba cooking',
  driver: 'car driving delivery cab vehicle',
  cleaner: 'cleaning housekeeping sweeping wash',
  guard: 'security watchman gate',
  helper: 'assistant loader support staff',
};

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function fnv1aHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateLocalEmbedding(text) {
  const vec = new Float64Array(LOCAL_DIM);
  const tokens = tokenize(text);

  const addFeature = (feat, weight) => {
    const idx = fnv1aHash(feat) % LOCAL_DIM;
    const sign = fnv1aHash(`${feat}_s`) % 2 === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  };

  for (const token of tokens) {
    addFeature(`w:${token}`, 1.5);
    const expanded = SYNONYM_MAP[token];
    if (expanded) {
      for (const syn of expanded.split(' ')) {
        addFeature(`w:${syn}`, 0.5);
      }
    }
    if (token.length >= 3) {
      for (let i = 0; i <= token.length - 3; i += 1) {
        addFeature(`c:${token.slice(i, i + 3)}`, 0.35);
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < LOCAL_DIM; i += 1) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm) || 1;

  const normalized = new Array(LOCAL_DIM);
  for (let i = 0; i < LOCAL_DIM; i += 1) {
    normalized[i] = Number((vec[i] / norm).toFixed(6));
  }
  return normalized;
}

export async function generateEmbedding(text) {
  const cleanText = String(text || '').trim().slice(0, 4000);
  if (!cleanText) {
    return { embedding: generateLocalEmbedding('empty'), model: 'local-semantic-256' };
  }

  if (env.aiProvider === 'gemini' && env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiEmbeddingModel}:embedContent?key=${env.geminiApiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: `models/${env.geminiEmbeddingModel}`,
          content: { parts: [{ text: cleanText }] },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const values = data?.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return { embedding: values, model: env.geminiEmbeddingModel };
        }
      }
    } catch {
      // Fall back to local embedding if Gemini embedding API is unreachable
    }
  }

  if (env.aiProvider === 'openai' && env.openaiApiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.openaiEmbeddingModel,
          input: cleanText,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const values = data?.data?.[0]?.embedding;
        if (Array.isArray(values) && values.length > 0) {
          return { embedding: values, model: env.openaiEmbeddingModel };
        }
      }
    } catch {
      // Fall back to local embedding
    }
  }

  return {
    embedding: generateLocalEmbedding(cleanText),
    model: 'local-semantic-256',
  };
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
