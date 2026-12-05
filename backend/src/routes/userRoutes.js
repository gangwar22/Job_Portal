import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Rating } from '../models/Rating.js';
import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { indexUserProfileChunk } from '../services/ragService.js';
import {
  isValidObjectId,
  parseLocationCoordinates,
  sanitizeText,
} from '../utils/validators.js';

const router = express.Router();

// GET /api/users/profile
router.get('/profile', authenticate, async (req, res, next) => {
  try {
    const user = req.user;
    let stats = {};

    if (user.role === 'worker') {
      const [totalApplications, shortlisted, hired, completed] = await Promise.all([
        Application.countDocuments({ worker: user._id }),
        Application.countDocuments({ worker: user._id, status: 'Shortlisted' }),
        Application.countDocuments({ worker: user._id, status: 'Hired' }),
        Application.countDocuments({ worker: user._id, status: 'Completed' }),
      ]);
      stats = { totalApplications, shortlisted, hired, completed };
    } else {
      const [totalJobs, openJobs, completedJobs] = await Promise.all([
        Job.countDocuments({ recruiter: user._id }),
        Job.countDocuments({ recruiter: user._id, status: 'Open' }),
        Job.countDocuments({ recruiter: user._id, status: 'Completed' }),
      ]);
      stats = { totalJobs, openJobs, completedJobs };
    }

    res.json({
      user: user.toSafeJSON({ includePhone: true }),
      stats,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/profile
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const { name, profile } = req.body || {};

    if (name !== undefined) {
      const cleanName = sanitizeText(name, 80);
      if (cleanName.length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters.' });
      }
      user.name = cleanName;
    }

    if (profile && typeof profile === 'object') {
      if (profile.bio !== undefined) user.profile.bio = sanitizeText(profile.bio, 400);
      if (profile.areaName !== undefined) user.profile.areaName = sanitizeText(profile.areaName, 120);
      if (profile.city !== undefined) user.profile.city = sanitizeText(profile.city, 80);
      if (profile.businessName !== undefined) {
        user.profile.businessName = sanitizeText(profile.businessName, 120);
      }
      if (profile.experienceYears !== undefined) {
        const exp = Number(profile.experienceYears);
        if (Number.isFinite(exp) && exp >= 0 && exp <= 60) {
          user.profile.experienceYears = exp;
        }
      }
      if (Array.isArray(profile.skills)) {
        user.profile.skills = profile.skills
          .map((s) => sanitizeText(s, 50))
          .filter(Boolean)
          .slice(0, 15);
      }
      if (Array.isArray(profile.preferredCategories)) {
        user.profile.preferredCategories = profile.preferredCategories
          .map((c) => sanitizeText(c, 50))
          .filter(Boolean)
          .slice(0, 11);
      }
      if (['en', 'hi'].includes(profile.language)) {
        user.profile.language = profile.language;
      }
      if (profile.savedLocation) {
        const parsed = parseLocationCoordinates(profile.savedLocation);
        if (!parsed) {
          return res.status(400).json({ message: 'Invalid location coordinates.' });
        }
        user.profile.savedLocation = parsed;
      }
    }

    await user.save();
    await indexUserProfileChunk(user._id);

    res.json({ user: user.toSafeJSON({ includePhone: true }) });
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id/ratings
router.get('/:id/ratings', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const ratings = await Rating.find({ toUser: targetUser._id })
      .populate('fromUser', 'name role profile.businessName')
      .populate('job', 'title category wageAmount wageType address')
      .sort({ createdAt: -1 });

    let completedHistory = [];
    if (targetUser.role === 'worker') {
      const completedApps = await Application.find({
        worker: targetUser._id,
        status: 'Completed',
      })
        .populate({
          path: 'job',
          select: 'title category wageAmount wageType address duration recruiter updatedAt',
          populate: { path: 'recruiter', select: 'name profile.businessName' },
        })
        .sort({ updatedAt: -1 })
        .limit(20);
      completedHistory = completedApps.map((a) => a.job).filter(Boolean);
    } else {
      completedHistory = await Job.find({
        recruiter: targetUser._id,
        status: 'Completed',
      })
        .select('title category wageAmount wageType address duration updatedAt')
        .sort({ updatedAt: -1 })
        .limit(20);
    }

    res.json({
      user: targetUser.toSafeJSON({ includePhone: false }),
      ratings,
      completedHistory,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
