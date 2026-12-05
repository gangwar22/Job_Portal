import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Chunk } from '../models/Chunk.js';
import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { Rating } from '../models/Rating.js';
import { User } from '../models/User.js';
import { Conversation } from '../models/Conversation.js';
import { generateEmbedding, cosineSimilarity } from './embeddingService.js';
import { generateGroundedAnswer } from './llmService.js';

async function upsertChunk({ userId, sourceType, sourceId, text, metadata = {} }) {
  const { embedding } = await generateEmbedding(text);
  await Chunk.findOneAndUpdate(
    { userId, sourceType, sourceId: String(sourceId) },
    {
      userId,
      sourceType,
      sourceId: String(sourceId),
      text,
      embedding,
      metadata,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

export async function indexUserProfileChunk(userId) {
  const user = await User.findById(userId);
  if (!user) return;

  const ratingSummary =
    user.ratingCount === 0
      ? 'Current rating is New (0 ratings received).'
      : `Current average rating is ${user.averageRating.toFixed(1)} out of 5 stars from ${user.ratingCount} rating(s).`;

  const skills =
    user.profile?.skills?.length > 0 ? ` Skills: ${user.profile.skills.join(', ')}.` : '';
  const area = user.profile?.areaName ? ` Area: ${user.profile.areaName}.` : '';

  const text = `${user.name} (${user.role}). ${ratingSummary}${skills}${area}`;

  await upsertChunk({
    userId: user._id,
    sourceType: 'profile',
    sourceId: user._id.toString(),
    text,
    metadata: {
      role: user.role,
      averageRating: user.averageRating,
      ratingCount: user.ratingCount,
    },
  });
}

export async function indexApplicationChunk(applicationId) {
  const app = await Application.findById(applicationId)
    .populate({
      path: 'job',
      populate: { path: 'recruiter', select: 'name profile.businessName' },
    })
    .populate('worker', 'name');

  if (!app || !app.job) return;

  const job = app.job;
  const recruiterLabel = job.recruiter?.profile?.businessName || job.recruiter?.name || 'Local Recruiter';
  const text = `Applied to ${job.title} (${job.category}) at ${recruiterLabel}, ${job.address}. Payment: Rs ${job.wageAmount} ${job.wageType}. Timing: ${job.timing}. Duration: ${job.duration}. Application status: ${app.status}. Job status: ${job.status}.`;

  await upsertChunk({
    userId: app.worker._id || app.worker,
    sourceType: 'application',
    sourceId: app._id.toString(),
    text,
    metadata: {
      jobId: job._id.toString(),
      title: job.title,
      category: job.category,
      wageAmount: job.wageAmount,
      wageType: job.wageType,
      status: app.status,
      jobStatus: job.status,
      recruiterName: recruiterLabel,
    },
  });
}

export async function indexJobHistoryChunksForJob(jobId) {
  const job = await Job.findById(jobId).populate('recruiter', 'name profile.businessName');
  if (!job) return;

  const apps = await Application.find({ job: jobId });
  await Promise.all(apps.map((app) => indexApplicationChunk(app._id)));

  // Also index recruiter's own job summary chunk
  const recruiterId = job.recruiter?._id || job.recruiter;
  const recruiterText = `Posted job ${job.title} (${job.category}) at ${job.address}. Payment: Rs ${job.wageAmount} ${job.wageType}. Workers required: ${job.workersRequired}. Current status: ${job.status}.`;
  await upsertChunk({
    userId: recruiterId,
    sourceType: 'job_history',
    sourceId: job._id.toString(),
    text: recruiterText,
    metadata: {
      jobId: job._id.toString(),
      title: job.title,
      wageAmount: job.wageAmount,
      wageType: job.wageType,
      status: job.status,
    },
  });
}

export async function indexRatingChunk(ratingId) {
  const rating = await Rating.findById(ratingId)
    .populate('fromUser', 'name role profile.businessName')
    .populate('job', 'title category wageAmount wageType');

  if (!rating || !rating.job) return;

  const fromLabel =
    rating.fromUser?.profile?.businessName || rating.fromUser?.name || 'User';
  const commentPart = rating.comment ? ` Comment: "${rating.comment}".` : '';
  const text = `Received ${rating.stars}-star rating from ${fromLabel} for ${rating.job.title} (${rating.job.category}).${commentPart}`;

  await upsertChunk({
    userId: rating.toUser,
    sourceType: 'rating',
    sourceId: rating._id.toString(),
    text,
    metadata: {
      jobId: rating.job._id.toString(),
      title: rating.job.title,
      stars: rating.stars,
      fromName: fromLabel,
    },
  });

  await indexUserProfileChunk(rating.toUser);
}

export async function reindexUserChunks(userId) {
  await indexUserProfileChunk(userId);
  const apps = await Application.find({ worker: userId }).select('_id');
  for (const app of apps) {
    await indexApplicationChunk(app._id);
  }
  const ratings = await Rating.find({ toUser: userId }).select('_id');
  for (const rating of ratings) {
    await indexRatingChunk(rating._id);
  }
  const postedJobs = await Job.find({ recruiter: userId }).select('_id');
  for (const job of postedJobs) {
    await indexJobHistoryChunksForJob(job._id);
  }
}

function detectIntent(question) {
  const q = String(question || '').toLowerCase();
  if (/(near|nearby|around|open job|available job|find job|paas|aaspas|kaam)/i.test(q)) {
    return 'nearby_jobs';
  }
  if (/(rating|stars|score|review)/i.test(q)) {
    return 'ratings';
  }
  if (/(shortlist|shortlisted)/i.test(q)) {
    return 'shortlisted';
  }
  if (/(completed|finished|past)/i.test(q)) {
    return 'completed_jobs';
  }
  if (/(most|highest|pay|wage|salary)/i.test(q)) {
    return 'compensation';
  }
  if (/(application|status|applied|hired|rejected)/i.test(q)) {
    return 'applications';
  }
  return 'general';
}

function tokenizeForOverlap(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2)
  );
}

function rerankChunks(chunks, question, intent) {
  const qTokens = tokenizeForOverlap(question);

  return chunks
    .map((chunk) => {
      const cTokens = tokenizeForOverlap(chunk.text);
      let matches = 0;
      for (const tok of qTokens) {
        if (cTokens.has(tok)) matches += 1;
      }
      const lexicalScore = qTokens.size > 0 ? matches / qTokens.size : 0;

      let intentBoost = 0;
      if (intent === 'ratings' && (chunk.sourceType === 'rating' || chunk.sourceType === 'profile')) {
        intentBoost = 0.25;
      } else if (
        (intent === 'applications' || intent === 'shortlisted' || intent === 'completed_jobs' || intent === 'compensation') &&
        (chunk.sourceType === 'application' || chunk.sourceType === 'job_history')
      ) {
        intentBoost = 0.2;
      }
      if (intent === 'shortlisted' && chunk.metadata?.status === 'Shortlisted') {
        intentBoost += 0.25;
      }
      if (intent === 'completed_jobs' && chunk.metadata?.status === 'Completed') {
        intentBoost += 0.25;
      }

      const vectorScore = Number(chunk.vectorScore || 0);
      const rerankScore = Number((vectorScore * 0.65 + lexicalScore * 0.25 + intentBoost).toFixed(4));

      return {
        ...chunk,
        vectorScore: Number(vectorScore.toFixed(4)),
        rerankScore,
      };
    })
    .sort((a, b) => b.rerankScore - a.rerankScore);
}

async function retrievePrivateUserChunks(userId, queryEmbedding, topK) {
  const objectUserId = new mongoose.Types.ObjectId(userId);

  if (env.vectorSearchEnabled) {
    try {
      const results = await Chunk.aggregate([
        {
          $vectorSearch: {
            index: env.vectorSearchIndex,
            path: 'embedding',
            queryVector: queryEmbedding,
            numCandidates: Math.max(topK * 5, 40),
            limit: topK,
            filter: { userId: objectUserId },
          },
        },
        {
          $project: {
            userId: 1,
            sourceType: 1,
            sourceId: 1,
            text: 1,
            metadata: 1,
            vectorScore: { $meta: 'vectorSearchScore' },
          },
        },
      ]);
      if (Array.isArray(results)) {
        return results.map((r) => ({
          chunkId: r._id.toString(),
          sourceType: r.sourceType,
          sourceId: r.sourceId,
          text: r.text,
          metadata: r.metadata || {},
          vectorScore: r.vectorScore || 0,
        }));
      }
    } catch {
      // Graceful fallback when Atlas Vector Search index is unavailable (e.g. local Mongo / tests)
    }
  }

  // Strictly scoped to authenticated userId
  const userChunks = await Chunk.find({ userId: objectUserId }).lean();
  const scored = userChunks.map((c) => ({
    chunkId: c._id.toString(),
    sourceType: c.sourceType,
    sourceId: c.sourceId,
    text: c.text,
    metadata: c.metadata || {},
    vectorScore: cosineSimilarity(queryEmbedding, c.embedding),
  }));

  scored.sort((a, b) => b.vectorScore - a.vectorScore);
  return scored.slice(0, topK);
}

async function retrieveNearbyPublicJobs({ user, lat, lng, radiusKm = 5 }) {
  let coords = null;
  if (Number.isFinite(Number(lng)) && Number.isFinite(Number(lat))) {
    coords = [Number(lng), Number(lat)];
  } else if (user.profile?.savedLocation?.coordinates?.length === 2) {
    coords = user.profile.savedLocation.coordinates;
  }

  if (!coords) return [];

  const cappedRadiusMeters = Math.min(Math.max(Number(radiusKm) || 5, 1), 10) * 1000;

  const jobs = await Job.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: coords },
        distanceField: 'distanceMeters',
        maxDistance: cappedRadiusMeters,
        query: { status: 'Open' },
        spherical: true,
      },
    },
    { $limit: 5 },
    {
      $lookup: {
        from: 'users',
        localField: 'recruiter',
        foreignField: '_id',
        as: 'recruiterInfo',
      },
    },
    {
      $project: {
        title: 1,
        category: 1,
        address: 1,
        wageAmount: 1,
        wageType: 1,
        distanceMeters: 1,
        recruiterName: {
          $ifNull: [
            { $arrayElemAt: ['$recruiterInfo.profile.businessName', 0] },
            { $ifNull: [{ $arrayElemAt: ['$recruiterInfo.name', 0] }, 'Local Recruiter'] },
          ],
        },
      },
    },
  ]);

  return jobs.map((j) => ({
    jobId: j._id.toString(),
    title: j.title,
    category: j.category,
    address: j.address,
    wageAmount: j.wageAmount,
    wageType: j.wageType,
    distanceMeters: Math.round(j.distanceMeters),
    recruiterName: j.recruiterName || 'Local Recruiter',
  }));
}

export async function askAssistant({ user, question, conversationId, lat, lng, radiusKm }) {
  const startedAt = Date.now();
  const cleanQuestion = String(question || '').trim().slice(0, 500);

  let conversation = null;
  if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
    conversation = await Conversation.findOne({ _id: conversationId, userId: user._id });
  }
  if (!conversation) {
    conversation = await Conversation.create({ userId: user._id, messages: [], debugLogs: [] });
  }

  const intent = detectIntent(cleanQuestion);
  const { embedding: queryEmbedding, model: embeddingModel } = await generateEmbedding(cleanQuestion);

  // Ensure user has at least their profile chunk indexed
  const chunkCount = await Chunk.countDocuments({ userId: user._id });
  if (chunkCount === 0) {
    await reindexUserChunks(user._id);
  }

  // Retrieve private records strictly for authenticated user._id
  const candidates = await retrievePrivateUserChunks(user._id, queryEmbedding, env.ragTopK);
  const reranked = rerankChunks(candidates, cleanQuestion, intent);
  const finalChunks = reranked.slice(0, env.ragFinalTopK);

  // Follow-up resolution: if user asks "which of those..." check recent history
  const recentHistory = conversation.messages.slice(-6);
  const historyMentionsNearby = recentHistory.some((m) =>
    /(open job|near you|nearby)/i.test(m.text)
  );

  let nearbyJobs = [];
  if (intent === 'nearby_jobs' || (intent === 'compensation' && historyMentionsNearby)) {
    nearbyJobs = await retrieveNearbyPublicJobs({ user, lat, lng, radiusKm });
  }

  const llmResponse = await generateGroundedAnswer({
    question: cleanQuestion,
    user,
    chunks: finalChunks,
    nearbyJobs,
    history: recentHistory,
  });

  const latencyMs = Date.now() - startedAt;

  conversation.messages.push(
    { role: 'user', text: cleanQuestion, createdAt: new Date() },
    { role: 'assistant', text: llmResponse.answer, createdAt: new Date() }
  );

  const debugEntry = {
    query: cleanQuestion,
    intent,
    retrievedChunks: finalChunks.map((c) => ({
      chunkId: c.chunkId,
      sourceType: c.sourceType,
      text: c.text,
      vectorScore: c.vectorScore,
      rerankScore: c.rerankScore,
    })),
    nearbyJobsCount: nearbyJobs.length,
    nearbyJobs,
    fallbackUsed: llmResponse.fallbackUsed,
    provider: llmResponse.provider,
    model: llmResponse.model,
    embeddingModel,
    topK: env.ragTopK,
    finalTopK: env.ragFinalTopK,
    latencyMs,
    answer: llmResponse.answer,
    createdAt: new Date(),
  };

  conversation.debugLogs.push(debugEntry);
  await conversation.save();

  return {
    conversationId: conversation._id.toString(),
    answer: llmResponse.answer,
    debug: debugEntry,
  };
}
