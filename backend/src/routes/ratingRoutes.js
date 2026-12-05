import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Rating } from '../models/Rating.js';
import { User } from '../models/User.js';
import { indexRatingChunk } from '../services/ragService.js';
import { isValidObjectId, sanitizeText } from '../utils/validators.js';

const router = express.Router();

async function recalculateUserRating(userId) {
  const stats = await Rating.aggregate([
    { $match: { toUser: userId } },
    {
      $group: {
        _id: '$toUser',
        avgStars: { $avg: '$stars' },
        count: { $sum: 1 },
      },
    },
  ]);

  const averageRating = stats[0] ? Number(stats[0].avgStars.toFixed(2)) : 0;
  const ratingCount = stats[0] ? stats[0].count : 0;

  await User.findByIdAndUpdate(userId, {
    averageRating,
    ratingCount,
  });

  return { averageRating, ratingCount };
}

// POST /api/ratings
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { jobId, toUserId, stars, comment } = req.body || {};

    if (!isValidObjectId(jobId)) {
      return res.status(400).json({ message: 'Valid jobId is required.' });
    }

    const numericStars = Number(stars);
    if (!Number.isInteger(numericStars) || numericStars < 1 || numericStars > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5 stars.' });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found.' });
    }

    if (job.status !== 'Completed') {
      return res.status(400).json({
        message: 'Ratings can only be submitted after the job is marked Completed.',
      });
    }

    let resolvedToUserId = null;

    if (req.user.role === 'recruiter') {
      if (!job.recruiter.equals(req.user._id)) {
        return res.status(403).json({ message: 'Only participants of this job can submit ratings.' });
      }
      if (!isValidObjectId(toUserId)) {
        return res.status(400).json({ message: 'Valid toUserId (worker) is required.' });
      }
      const workerApp = await Application.findOne({
        job: job._id,
        worker: toUserId,
        status: { $in: ['Hired', 'Completed'] },
      });
      if (!workerApp) {
        return res.status(403).json({
          message: 'You can only rate workers who were hired for this job.',
        });
      }
      resolvedToUserId = workerApp.worker;
    } else {
      // Worker rating recruiter
      const workerApp = await Application.findOne({
        job: job._id,
        worker: req.user._id,
        status: { $in: ['Hired', 'Completed'] },
      });
      if (!workerApp) {
        return res.status(403).json({
          message: 'Only workers hired on this completed job can rate the recruiter.',
        });
      }
      if (toUserId && !job.recruiter.equals(toUserId)) {
        return res.status(400).json({ message: 'Worker can only rate the job recruiter.' });
      }
      resolvedToUserId = job.recruiter;
    }

    const existing = await Rating.findOne({
      job: job._id,
      fromUser: req.user._id,
    });
    if (existing) {
      return res.status(409).json({
        message: 'You have already submitted a rating for this job.',
      });
    }

    const rating = await Rating.create({
      job: job._id,
      fromUser: req.user._id,
      toUser: resolvedToUserId,
      stars: numericStars,
      comment: sanitizeText(comment || '', 500),
    });

    const updatedStats = await recalculateUserRating(resolvedToUserId);
    await indexRatingChunk(rating._id);

    res.status(201).json({
      rating,
      recipientRatingStats: updatedStats,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/ratings/user/:userId
router.get('/user/:userId', authenticate, async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const ratings = await Rating.find({ toUser: user._id })
      .populate('fromUser', 'name role profile.businessName')
      .populate('job', 'title category wageAmount wageType')
      .sort({ createdAt: -1 });

    res.json({
      user: user.toSafeJSON({ includePhone: false }),
      ratings,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/ratings/job/:jobId
router.get('/job/:jobId', authenticate, async (req, res, next) => {
  try {
    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    const ratings = await Rating.find({ job: job._id })
      .populate('fromUser', 'name role profile.businessName')
      .populate('toUser', 'name role profile.businessName')
      .sort({ createdAt: -1 });

    res.json({ ratings });
  } catch (err) {
    next(err);
  }
});

export default router;
