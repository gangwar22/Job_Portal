import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Rating } from '../models/Rating.js';
import {
  indexApplicationChunk,
  indexJobHistoryChunksForJob,
} from '../services/ragService.js';
import { isValidObjectId } from '../utils/validators.js';

const router = express.Router();

// POST /api/applications/:jobId/apply (Worker only)
router.post('/:jobId/apply', authenticate, requireRole('worker'), async (req, res, next) => {
  try {
    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    if (job.status !== 'Open') {
      return res.status(400).json({ message: 'Applications are closed for this job.' });
    }

    const existing = await Application.findOne({ job: job._id, worker: req.user._id });
    if (existing) {
      return res.status(409).json({ message: 'You have already applied to this job.' });
    }

    const application = await Application.create({
      job: job._id,
      worker: req.user._id,
      status: 'Applied',
    });

    await indexApplicationChunk(application._id);

    res.status(201).json({ application });
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/my-applications (Worker only)
router.get('/my-applications', authenticate, requireRole('worker'), async (req, res, next) => {
  try {
    const applications = await Application.find({ worker: req.user._id })
      .populate({
        path: 'job',
        populate: {
          path: 'recruiter',
          select: 'name averageRating ratingCount profile.businessName',
        },
      })
      .sort({ appliedAt: -1 })
      .lean();

    const myRatings = await Rating.find({ fromUser: req.user._id }).select('job').lean();
    const ratedJobIds = new Set(myRatings.map((r) => r.job.toString()));

    const enriched = applications.map((app) => {
      const job = app.job;
      const recruiter = job?.recruiter;
      return {
        ...app,
        hasRated: job ? ratedJobIds.has(job._id.toString()) : false,
        job: job
          ? {
              ...job,
              recruiter: recruiter
                ? {
                    ...recruiter,
                    displayRating:
                      recruiter.ratingCount === 0
                        ? 'New'
                        : Number((recruiter.averageRating || 0).toFixed(1)),
                  }
                : null,
            }
          : null,
      };
    });

    const summary = {
      total: enriched.length,
      applied: enriched.filter((a) => a.status === 'Applied').length,
      shortlisted: enriched.filter((a) => a.status === 'Shortlisted').length,
      hired: enriched.filter((a) => a.status === 'Hired').length,
      completed: enriched.filter((a) => a.status === 'Completed').length,
      rejected: enriched.filter((a) => a.status === 'Rejected').length,
    };

    res.json({ summary, applications: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/job/:jobId (Recruiter owner only)
router.get('/job/:jobId', authenticate, requireRole('recruiter'), async (req, res, next) => {
  try {
    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    if (!job.recruiter.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the job owner can view applicants.' });
    }

    const applications = await Application.find({ job: job._id })
      .populate(
        'worker',
        'name role averageRating ratingCount profile.skills profile.experienceYears profile.areaName profile.bio'
      )
      .sort({ appliedAt: -1 })
      .lean();

    const ratingsGiven = await Rating.find({
      job: job._id,
      fromUser: req.user._id,
    })
      .select('toUser stars comment')
      .lean();

    const ratedMap = new Map(ratingsGiven.map((r) => [r.toUser.toString(), r]));

    let enriched = applications.map((app) => {
      const worker = app.worker;
      return {
        ...app,
        worker: worker
          ? {
              ...worker,
              displayRating:
                worker.ratingCount === 0
                  ? 'New'
                  : Number((worker.averageRating || 0).toFixed(1)),
            }
          : null,
        ratingGiven: worker ? ratedMap.get(worker._id.toString()) || null : null,
      };
    });

    if (req.query.sortBy === 'rating') {
      enriched.sort((a, b) => {
        const ratingDiff = (b.worker?.averageRating || 0) - (a.worker?.averageRating || 0);
        if (ratingDiff !== 0) return ratingDiff;
        return (b.worker?.ratingCount || 0) - (a.worker?.ratingCount || 0);
      });
    }

    res.json({ job, applicants: enriched });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/applications/:id/status (Recruiter owner only)
router.patch('/:id/status', authenticate, requireRole('recruiter'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid application ID' });
    }

    const allowedTransitions = ['Shortlisted', 'Rejected', 'Hired', 'Completed'];
    if (!allowedTransitions.includes(status)) {
      return res.status(400).json({
        message: 'Status must be Shortlisted, Rejected, Hired, or Completed.',
      });
    }

    const application = await Application.findById(id).populate('job');
    if (!application || !application.job) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (!application.job.recruiter.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the job owner can manage applicants.' });
    }

    if (application.job.status === 'Closed') {
      return res.status(400).json({ message: 'Cannot update applicants on a closed job.' });
    }

    application.status = status;
    await application.save();

    let jobStatusUpdated = false;
    if (status === 'Hired' && application.job.status === 'Open') {
      application.job.status = 'In Progress';
      await application.job.save();
      jobStatusUpdated = true;
    }

    if (jobStatusUpdated) {
      await indexJobHistoryChunksForJob(application.job._id);
    } else {
      await indexApplicationChunk(application._id);
    }

    res.json({
      application,
      jobStatus: application.job.status,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
