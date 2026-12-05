import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { Job, JOB_CATEGORIES, JOB_STATUSES, WAGE_TYPES } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Rating } from '../models/Rating.js';
import { indexJobHistoryChunksForJob } from '../services/ragService.js';
import {
  isValidObjectId,
  parseLocationCoordinates,
  sanitizeText,
} from '../utils/validators.js';

const router = express.Router();

function isPastDate(dateInput) {
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return { valid: false, isPast: true };
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const inputDay = new Date(parsed);
  inputDay.setHours(0, 0, 0, 0);
  return { valid: true, isPast: inputDay < todayStart, date: parsed };
}

// POST /api/jobs (Recruiter only)
router.post('/', authenticate, requireRole('recruiter'), async (req, res, next) => {
  try {
    const {
      title,
      category,
      description,
      workersRequired,
      address,
      location,
      wageAmount,
      wageType,
      timing,
      startDate,
      duration,
      requirements,
    } = req.body || {};

    const cleanTitle = sanitizeText(title, 120);
    const cleanDesc = sanitizeText(description, 1500);
    const cleanAddress = sanitizeText(address, 300);
    const cleanTiming = sanitizeText(timing, 100);
    const cleanDuration = sanitizeText(duration, 100);
    const cleanReqs = sanitizeText(requirements || '', 500);

    if (!cleanTitle || !cleanDesc || !cleanAddress || !cleanTiming || !cleanDuration) {
      return res.status(400).json({ message: 'All required job fields must be filled.' });
    }
    if (!JOB_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Please select a valid work category.' });
    }
    if (!WAGE_TYPES.includes(wageType)) {
      return res.status(400).json({ message: 'Payment type must be Daily, Hourly, or Per Job.' });
    }

    const numericWage = Number(wageAmount);
    if (!Number.isFinite(numericWage) || numericWage <= 0) {
      return res.status(400).json({ message: 'Salary amount must be a positive number.' });
    }

    const numericWorkers = Number(workersRequired || 1);
    if (!Number.isInteger(numericWorkers) || numericWorkers < 1 || numericWorkers > 100) {
      return res.status(400).json({ message: 'Required workers must be at least 1.' });
    }

    const parsedLoc = parseLocationCoordinates(location);
    if (!parsedLoc) {
      return res.status(400).json({ message: 'Valid job map location (latitude & longitude) is required.' });
    }

    const dateCheck = isPastDate(startDate);
    if (!dateCheck.valid || dateCheck.isPast) {
      return res.status(400).json({ message: 'Start date must be today or a future date.' });
    }

    const job = await Job.create({
      recruiter: req.user._id,
      title: cleanTitle,
      category,
      description: cleanDesc,
      workersRequired: numericWorkers,
      address: cleanAddress,
      location: parsedLoc,
      wageAmount: numericWage,
      wageType,
      timing: cleanTiming,
      startDate: dateCheck.date,
      duration: cleanDuration,
      requirements: cleanReqs,
      status: 'Open',
    });

    await indexJobHistoryChunksForJob(job._id);

    res.status(201).json({ job });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/nearby
router.get('/nearby', authenticate, async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ message: 'Valid lat and lng query parameters are required.' });
    }

    const requestedRadius = Number(req.query.radius) || 5;
    const radiusKm = Math.min(Math.max(requestedRadius, 1), 10);
    const maxDistanceMeters = radiusKm * 1000;

    const geoQuery = { status: 'Open' };
    if (req.query.category && req.query.category !== 'All' && JOB_CATEGORIES.includes(req.query.category)) {
      geoQuery.category = req.query.category;
    }

    const pipeline = [
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [lng, lat] },
          distanceField: 'distanceMeters',
          maxDistance: maxDistanceMeters,
          query: geoQuery,
          spherical: true,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'recruiter',
          foreignField: '_id',
          as: 'recruiterDoc',
        },
      },
      { $unwind: { path: '$recruiterDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          title: 1,
          category: 1,
          description: 1,
          address: 1,
          location: 1,
          wageAmount: 1,
          wageType: 1,
          timing: 1,
          startDate: 1,
          duration: 1,
          workersRequired: 1,
          requirements: 1,
          status: 1,
          createdAt: 1,
          distanceMeters: 1,
          recruiter: {
            _id: '$recruiterDoc._id',
            name: '$recruiterDoc.name',
            businessName: '$recruiterDoc.profile.businessName',
            averageRating: '$recruiterDoc.averageRating',
            ratingCount: '$recruiterDoc.ratingCount',
          },
        },
      },
      { $sort: { distanceMeters: 1, createdAt: -1 } },
      { $limit: 100 },
    ];

    let jobs = await Job.aggregate(pipeline);

    if (req.query.search) {
      const q = String(req.query.search).trim().toLowerCase();
      jobs = jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.category.toLowerCase().includes(q) ||
          j.address.toLowerCase().includes(q)
      );
    }

    // Attach current worker's application status if worker
    let appMap = new Map();
    if (req.user.role === 'worker' && jobs.length > 0) {
      const jobIds = jobs.map((j) => j._id);
      const apps = await Application.find({
        worker: req.user._id,
        job: { $in: jobIds },
      }).select('job status');
      appMap = new Map(apps.map((a) => [a.job.toString(), a.status]));
    }

    const enriched = jobs.map((j) => ({
      ...j,
      distanceKm: Number((j.distanceMeters / 1000).toFixed(2)),
      recruiter: {
        ...j.recruiter,
        displayRating:
          !j.recruiter || j.recruiter.ratingCount === 0
            ? 'New'
            : Number((j.recruiter.averageRating || 0).toFixed(1)),
      },
      applicationStatus: appMap.get(j._id.toString()) || null,
    }));

    res.json({
      radiusKm,
      count: enriched.length,
      jobs: enriched,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/my-jobs (Recruiter only)
router.get('/my-jobs', authenticate, requireRole('recruiter'), async (req, res, next) => {
  try {
    const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }).lean();
    const jobIds = jobs.map((j) => j._id);

    const appStats = await Application.aggregate([
      { $match: { job: { $in: jobIds } } },
      {
        $group: {
          _id: { job: '$job', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const countsByJob = new Map();
    let totalApplications = 0;
    let shortlistedCandidates = 0;
    let hiredWorkers = 0;

    for (const row of appStats) {
      const jId = row._id.job.toString();
      const status = row._id.status;
      if (!countsByJob.has(jId)) {
        countsByJob.set(jId, {
          total: 0,
          Applied: 0,
          Shortlisted: 0,
          Rejected: 0,
          Hired: 0,
          Completed: 0,
        });
      }
      const bucket = countsByJob.get(jId);
      bucket[status] = row.count;
      bucket.total += row.count;

      totalApplications += row.count;
      if (status === 'Shortlisted') shortlistedCandidates += row.count;
      if (status === 'Hired') hiredWorkers += row.count;
    }

    const enrichedJobs = jobs.map((job) => ({
      ...job,
      applicantStats: countsByJob.get(job._id.toString()) || {
        total: 0,
        Applied: 0,
        Shortlisted: 0,
        Rejected: 0,
        Hired: 0,
        Completed: 0,
      },
    }));

    const summary = {
      totalJobsPosted: jobs.length,
      openJobs: jobs.filter((j) => j.status === 'Open').length,
      inProgressJobs: jobs.filter((j) => j.status === 'In Progress').length,
      completedJobs: jobs.filter((j) => j.status === 'Completed').length,
      closedJobs: jobs.filter((j) => j.status === 'Closed').length,
      applicationsReceived: totalApplications,
      shortlistedCandidates,
      hiredWorkers,
    };

    res.json({ summary, jobs: enrichedJobs });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const job = await Job.findById(id).populate(
      'recruiter',
      'name role averageRating ratingCount profile.businessName profile.areaName profile.city'
    );

    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    let myApplication = null;
    let hasRated = false;
    if (req.user.role === 'worker') {
      myApplication = await Application.findOne({ job: job._id, worker: req.user._id });
      const existingRating = await Rating.findOne({ job: job._id, fromUser: req.user._id });
      hasRated = Boolean(existingRating);
    }

    const recruiterObj = job.recruiter
      ? {
          _id: job.recruiter._id,
          name: job.recruiter.name,
          businessName: job.recruiter.profile?.businessName || '',
          areaName: job.recruiter.profile?.areaName || '',
          averageRating: job.recruiter.averageRating,
          ratingCount: job.recruiter.ratingCount,
          displayRating:
            job.recruiter.ratingCount === 0
              ? 'New'
              : Number(job.recruiter.averageRating.toFixed(1)),
        }
      : null;

    res.json({
      job: {
        ...job.toObject(),
        recruiter: recruiterObj,
      },
      myApplication,
      hasRated,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/jobs/:id (Recruiter owner only)
router.put('/:id', authenticate, requireRole('recruiter'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    if (!job.recruiter.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only edit your own jobs.' });
    }

    const {
      title,
      category,
      description,
      workersRequired,
      address,
      location,
      wageAmount,
      wageType,
      timing,
      startDate,
      duration,
      requirements,
    } = req.body || {};

    if (title !== undefined) {
      const clean = sanitizeText(title, 120);
      if (!clean) return res.status(400).json({ message: 'Title cannot be empty.' });
      job.title = clean;
    }
    if (category !== undefined) {
      if (!JOB_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: 'Invalid work category.' });
      }
      job.category = category;
    }
    if (description !== undefined) {
      const clean = sanitizeText(description, 1500);
      if (!clean) return res.status(400).json({ message: 'Description cannot be empty.' });
      job.description = clean;
    }
    if (address !== undefined) {
      const clean = sanitizeText(address, 300);
      if (!clean) return res.status(400).json({ message: 'Address cannot be empty.' });
      job.address = clean;
    }
    if (timing !== undefined) {
      const clean = sanitizeText(timing, 100);
      if (!clean) return res.status(400).json({ message: 'Work timing cannot be empty.' });
      job.timing = clean;
    }
    if (duration !== undefined) {
      const clean = sanitizeText(duration, 100);
      if (!clean) return res.status(400).json({ message: 'Duration cannot be empty.' });
      job.duration = clean;
    }
    if (requirements !== undefined) {
      job.requirements = sanitizeText(requirements, 500);
    }
    if (workersRequired !== undefined) {
      const num = Number(workersRequired);
      if (!Number.isInteger(num) || num < 1 || num > 100) {
        return res.status(400).json({ message: 'Required workers must be a positive integer.' });
      }
      job.workersRequired = num;
    }
    if (wageAmount !== undefined) {
      const num = Number(wageAmount);
      if (!Number.isFinite(num) || num <= 0) {
        return res.status(400).json({ message: 'Salary amount must be positive.' });
      }
      job.wageAmount = num;
    }
    if (wageType !== undefined) {
      if (!WAGE_TYPES.includes(wageType)) {
        return res.status(400).json({ message: 'Invalid payment type.' });
      }
      job.wageType = wageType;
    }
    if (startDate !== undefined) {
      const dateCheck = isPastDate(startDate);
      if (!dateCheck.valid || dateCheck.isPast) {
        return res.status(400).json({ message: 'Start date cannot be in the past.' });
      }
      job.startDate = dateCheck.date;
    }
    if (location !== undefined) {
      const parsedLoc = parseLocationCoordinates(location);
      if (!parsedLoc) {
        return res.status(400).json({ message: 'Valid map coordinates are required.' });
      }
      job.location = parsedLoc;
    }

    await job.save();
    await indexJobHistoryChunksForJob(job._id);

    res.json({ job });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/jobs/:id/status (Recruiter owner only)
router.patch('/:id/status', authenticate, requireRole('recruiter'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }
    if (!JOB_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid job status.' });
    }

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    if (!job.recruiter.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only update your own jobs.' });
    }

    job.status = status;
    await job.save();

    if (status === 'Completed') {
      await Application.updateMany(
        { job: job._id, status: 'Hired' },
        { $set: { status: 'Completed' } }
      );
    }

    await indexJobHistoryChunksForJob(job._id);

    res.json({ job });
  } catch (err) {
    next(err);
  }
});

export default router;
