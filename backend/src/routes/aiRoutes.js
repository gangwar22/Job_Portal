import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { Conversation } from '../models/Conversation.js';
import { Chunk } from '../models/Chunk.js';
import { askAssistant } from '../services/ragService.js';
import { isValidObjectId, sanitizeText } from '../utils/validators.js';

const router = express.Router();

// POST /api/ai/ask
router.post('/ask', authenticate, aiLimiter, async (req, res, next) => {
  try {
    const { question, conversationId, lat, lng, radiusKm } = req.body || {};
    const cleanQuestion = sanitizeText(question, 500);

    if (!cleanQuestion) {
      return res.status(400).json({ message: 'Please ask a question.' });
    }

    // Security requirement: userId strictly comes from req.user (JWT), never req.body
    const result = await askAssistant({
      user: req.user,
      question: cleanQuestion,
      conversationId,
      lat,
      lng,
      radiusKm,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/history
router.get('/history', authenticate, async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ userId: req.user._id })
      .select('_id messages createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();

    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/debug/:conversationId
router.get('/debug/:conversationId', authenticate, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({ message: 'Invalid conversation ID' });
    }

    // Strict userId isolation check
    const conversation = await Conversation.findOne({
      _id: conversationId,
      userId: req.user._id,
    }).lean();

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    const totalIndexedChunks = await Chunk.countDocuments({ userId: req.user._id });
    const sampleChunks = await Chunk.find({ userId: req.user._id })
      .select('sourceType sourceId text metadata updatedAt')
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();

    res.json({
      conversationId: conversation._id,
      messages: conversation.messages,
      debugLogs: conversation.debugLogs,
      totalIndexedChunks,
      indexedChunks: sampleChunks,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
