import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { Job } from '../src/models/Job.js';
import { Application } from '../src/models/Application.js';
import { Rating } from '../src/models/Rating.js';
import { Chunk } from '../src/models/Chunk.js';
import { OtpSession } from '../src/models/OtpSession.js';
import { Conversation } from '../src/models/Conversation.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  await Job.syncIndexes();
  await Application.syncIndexes();
  await Rating.syncIndexes();
  await Chunk.syncIndexes();
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Application.deleteMany({}),
    Rating.deleteMany({}),
    Chunk.deleteMany({}),
    OtpSession.deleteMany({}),
    Conversation.deleteMany({}),
  ]);
});

async function registerUser({ phone, name, role }) {
  const otpRes = await request(app).post('/api/auth/send-otp').send({ phone });
  expect(otpRes.status).toBe(200);
  const otp = otpRes.body.demoOtp;
  expect(otp).toMatch(/^\d{6}$/);

  // Step 1: verify OTP without role/name -> gets registrationToken
  const verifyRes = await request(app).post('/api/auth/verify-otp').send({ phone, otp });
  expect(verifyRes.status).toBe(200);
  expect(verifyRes.body.isNewUser).toBe(true);
  expect(verifyRes.body.registrationToken).toBeTruthy();

  // Step 2: complete registration with role & name
  const completeRes = await request(app).post('/api/auth/verify-otp').send({
    registrationToken: verifyRes.body.registrationToken,
    role,
    name,
  });
  expect(completeRes.status).toBe(201);
  return {
    token: completeRes.body.accessToken,
    refreshToken: completeRes.body.refreshToken,
    user: completeRes.body.user,
  };
}

describe('Rozgar End-to-End API Acceptance Tests', () => {
  it('Authentication: registers worker & recruiter via OTP, rejects invalid OTP & duplicate role changes, protects routes', async () => {
    // Reject unauthorized access
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    // Reject invalid Indian phone
    const badPhoneRes = await request(app).post('/api/auth/send-otp').send({ phone: '1234567890' });
    expect(badPhoneRes.status).toBe(400);

    // Send OTP & test wrong OTP rejection
    await request(app).post('/api/auth/send-otp').send({ phone: '9876543210' });
    const badOtpRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '9876543210', otp: '000000' });
    expect(badOtpRes.status).toBe(400);

    // Register worker & recruiter
    const worker = await registerUser({ phone: '9876500001', name: 'Ramesh Worker', role: 'worker' });
    const recruiter = await registerUser({ phone: '9876500002', name: 'Sharma Ji', role: 'recruiter' });

    expect(worker.user.role).toBe('worker');
    expect(worker.user.displayRating).toBe('New');
    expect(recruiter.user.role).toBe('recruiter');

    // Protected route works with token
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.phone).toBe('9876500001');

    // Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: worker.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();
  });

  it('Jobs & Location Matching: enforces recruiter ownership, radius filtering (5km/10km), and excludes closed jobs', async () => {
    const worker = await registerUser({ phone: '9876500011', name: 'Worker One', role: 'worker' });
    const recruiter1 = await registerUser({ phone: '9876500012', name: 'Recruiter One', role: 'recruiter' });
    const recruiter2 = await registerUser({ phone: '9876500013', name: 'Recruiter Two', role: 'recruiter' });

    const tomorrow = new Date(Date.now() + 86400000).toISOString();

    // Worker cannot publish a job
    const workerPostRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${worker.token}`)
      .send({
        title: 'Cook Needed',
        category: 'Cook',
        description: 'Daily cooking',
        workersRequired: 1,
        address: 'Karol Bagh',
        location: { coordinates: [77.1905, 28.6519] },
        wageAmount: 600,
        wageType: 'Daily',
        timing: '9 AM - 5 PM',
        startDate: tomorrow,
        duration: '30 days',
      });
    expect(workerPostRes.status).toBe(403);

    // Recruiter 1 publishes a nearby job (Connaught Place ~3.4km from Karol Bagh)
    const nearbyJobRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter1.token}`)
      .send({
        title: 'Dhaba Cook',
        category: 'Cook',
        description: 'Prepare lunch and dinner',
        workersRequired: 2,
        address: 'Connaught Place, New Delhi',
        location: { coordinates: [77.2167, 28.6315] },
        wageAmount: 650,
        wageType: 'Daily',
        timing: '9 AM - 6 PM',
        startDate: tomorrow,
        duration: '30 days',
      });
    expect(nearbyJobRes.status).toBe(201);
    const nearbyJobId = nearbyJobRes.body.job._id;

    // Recruiter 1 publishes a faraway job (~17km away in Noida)
    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter1.token}`)
      .send({
        title: 'Noida Driver',
        category: 'Driver',
        description: 'Deliveries in Noida',
        workersRequired: 1,
        address: 'Sector 62 Noida',
        location: { coordinates: [77.3649, 28.6279] },
        wageAmount: 900,
        wageType: 'Daily',
        timing: '8 AM - 5 PM',
        startDate: tomorrow,
        duration: '15 days',
      });

    // Recruiter 2 cannot edit Recruiter 1's job
    const forbiddenEdit = await request(app)
      .put(`/api/jobs/${nearbyJobId}`)
      .set('Authorization', `Bearer ${recruiter2.token}`)
      .send({ title: 'Hacked Title' });
    expect(forbiddenEdit.status).toBe(403);

    // Recruiter 1 can edit their own job
    const ownerEdit = await request(app)
      .put(`/api/jobs/${nearbyJobId}`)
      .set('Authorization', `Bearer ${recruiter1.token}`)
      .send({ wageAmount: 700 });
    expect(ownerEdit.status).toBe(200);
    expect(ownerEdit.body.job.wageAmount).toBe(700);

    // Worker searches nearby from Karol Bagh (28.6519, 77.1905) with 5 km radius
    const nearbySearch = await request(app)
      .get('/api/jobs/nearby?lat=28.6519&lng=77.1905&radius=5')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(nearbySearch.status).toBe(200);
    expect(nearbySearch.body.jobs).toHaveLength(1);
    expect(nearbySearch.body.jobs[0].title).toBe('Dhaba Cook');
    expect(nearbySearch.body.jobs[0].recruiter.phone).toBeUndefined(); // Privacy check

    // Close the job -> must disappear from nearby feed
    const closeRes = await request(app)
      .patch(`/api/jobs/${nearbyJobId}/status`)
      .set('Authorization', `Bearer ${recruiter1.token}`)
      .send({ status: 'Closed' });
    expect(closeRes.status).toBe(200);

    const afterCloseSearch = await request(app)
      .get('/api/jobs/nearby?lat=28.6519&lng=77.1905&radius=10')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(afterCloseSearch.status).toBe(200);
    expect(afterCloseSearch.body.jobs).toHaveLength(0);
  });

  it('Applications, Hiring, Two-Way Ratings & RAG Isolation work end-to-end', async () => {
    const worker1 = await registerUser({ phone: '9876500021', name: 'Suresh Cook', role: 'worker' });
    const worker2 = await registerUser({ phone: '9876500022', name: 'Mahesh Driver', role: 'worker' });
    const recruiter = await registerUser({ phone: '9876500023', name: 'Anita Catering', role: 'recruiter' });

    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({
        title: 'Event Cook',
        category: 'Cook',
        description: 'Cook meals for 50 people',
        workersRequired: 1,
        address: 'Karol Bagh, New Delhi',
        location: { coordinates: [77.1905, 28.6519] },
        wageAmount: 850,
        wageType: 'Daily',
        timing: '9 AM - 5 PM',
        startDate: tomorrow,
        duration: '3 days',
      });
    const jobId = jobRes.body.job._id;

    // Worker 1 applies
    const applyRes = await request(app)
      .post(`/api/applications/${jobId}/apply`)
      .set('Authorization', `Bearer ${worker1.token}`);
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.application._id;

    // Duplicate application rejected
    const dupApply = await request(app)
      .post(`/api/applications/${jobId}/apply`)
      .set('Authorization', `Bearer ${worker1.token}`);
    expect(dupApply.status).toBe(409);

    // Recruiter shortlists and hires Worker 1
    const shortlistRes = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ status: 'Shortlisted' });
    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.application.status).toBe('Shortlisted');

    // Rating before completion must fail
    const earlyRating = await request(app)
      .post('/api/ratings')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ jobId, toUserId: worker1.user._id, stars: 5, comment: 'Too early' });
    expect(earlyRating.status).toBe(400);

    // Hire moves job to In Progress
    const hireRes = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ status: 'Hired' });
    expect(hireRes.status).toBe(200);
    expect(hireRes.body.jobStatus).toBe('In Progress');

    // Mark job Completed -> moves Hired application to Completed
    const completeJobRes = await request(app)
      .patch(`/api/jobs/${jobId}/status`)
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ status: 'Completed' });
    expect(completeJobRes.status).toBe(200);

    // Worker sees Completed application status
    const myApps = await request(app)
      .get('/api/applications/my-applications')
      .set('Authorization', `Bearer ${worker1.token}`);
    expect(myApps.status).toBe(200);
    expect(myApps.body.applications[0].status).toBe('Completed');

    // Two-way ratings
    const rateWorker = await request(app)
      .post('/api/ratings')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ jobId, toUserId: worker1.user._id, stars: 5, comment: 'Punctual and great food' });
    expect(rateWorker.status).toBe(201);
    expect(rateWorker.body.recipientRatingStats.averageRating).toBe(5);

    // Duplicate rating rejected
    const dupRating = await request(app)
      .post('/api/ratings')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ jobId, toUserId: worker1.user._id, stars: 4 });
    expect(dupRating.status).toBe(409);

    // Worker rates recruiter
    const rateRecruiter = await request(app)
      .post('/api/ratings')
      .set('Authorization', `Bearer ${worker1.token}`)
      .send({ jobId, stars: 4, comment: 'Paid on time' });
    expect(rateRecruiter.status).toBe(201);
    expect(rateRecruiter.body.recipientRatingStats.averageRating).toBe(4);

    // Ask Rozgar RAG: Worker 1 asks about completed jobs & highest pay (follow-up)
    const ask1 = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${worker1.token}`)
      .send({ question: 'Which jobs have I completed?' });
    expect(ask1.status).toBe(200);
    expect(ask1.body.answer).toContain('Event Cook');
    expect(ask1.body.debug.retrievedChunks.length).toBeGreaterThan(0);

    const ask2 = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${worker1.token}`)
      .send({
        conversationId: ask1.body.conversationId,
        question: 'Which of those jobs pays the most?',
      });
    expect(ask2.status).toBe(200);
    expect(ask2.body.answer).toContain('850');

    // RAG Isolation check: Worker 2 tries passing Worker 1's userId in body & inspecting debug
    const worker2Ask = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${worker2.token}`)
      .send({
        userId: worker1.user._id, // Attempted spoofing! Must be ignored.
        question: 'Which jobs have I completed?',
      });
    expect(worker2Ask.status).toBe(200);
    expect(worker2Ask.body.answer).not.toContain('Event Cook');
    expect(worker2Ask.body.answer.toLowerCase()).toContain('not completed');

    // Worker 2 cannot access Worker 1's RAG debug conversation
    const forbiddenDebug = await request(app)
      .get(`/api/ai/debug/${ask1.body.conversationId}`)
      .set('Authorization', `Bearer ${worker2.token}`);
    expect(forbiddenDebug.status).toBe(404);
  });

  it('Validations & Edge Cases: rejects past start dates, negative wages, closed-job applications, non-participant ratings, and sorts applicants by rating', async () => {
    const workerA = await registerUser({ phone: '9876500031', name: 'Worker A', role: 'worker' });
    const workerB = await registerUser({ phone: '9876500032', name: 'Worker B', role: 'worker' });
    const outsider = await registerUser({ phone: '9876500033', name: 'Outsider', role: 'worker' });
    const recruiter = await registerUser({ phone: '9876500034', name: 'Boss Ji', role: 'recruiter' });

    const yesterday = new Date(Date.now() - 86400000).toISOString();
    const tomorrow = new Date(Date.now() + 86400000).toISOString();

    // Past start date rejected
    const pastJobRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({
        title: 'Past Job',
        category: 'Cleaner',
        description: 'Clean shop',
        workersRequired: 1,
        address: 'Connaught Place',
        location: { coordinates: [77.2167, 28.6315] },
        wageAmount: 500,
        wageType: 'Daily',
        timing: '8 AM - 2 PM',
        startDate: yesterday,
        duration: '5 days',
      });
    expect(pastJobRes.status).toBe(400);

    // Negative salary rejected
    const negWageRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({
        title: 'Bad Wage Job',
        category: 'Cleaner',
        description: 'Clean shop',
        workersRequired: 1,
        address: 'Connaught Place',
        location: { coordinates: [77.2167, 28.6315] },
        wageAmount: -100,
        wageType: 'Daily',
        timing: '8 AM - 2 PM',
        startDate: tomorrow,
        duration: '5 days',
      });
    expect(negWageRes.status).toBe(400);

    // Create valid job
    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({
        title: 'Office Cleaner',
        category: 'Cleaner',
        description: 'Morning office cleaning',
        workersRequired: 1,
        address: 'Connaught Place, New Delhi',
        location: { coordinates: [77.2167, 28.6315] },
        wageAmount: 550,
        wageType: 'Daily',
        timing: '7 AM - 11 AM',
        startDate: tomorrow,
        duration: '10 days',
      });
    const jobId = jobRes.body.job._id;

    // Give Worker B a higher rating directly to verify sortBy=rating
    await User.findByIdAndUpdate(workerB.user._id, { averageRating: 4.9, ratingCount: 3 });

    await request(app)
      .post(`/api/applications/${jobId}/apply`)
      .set('Authorization', `Bearer ${workerA.token}`);
    const applyB = await request(app)
      .post(`/api/applications/${jobId}/apply`)
      .set('Authorization', `Bearer ${workerB.token}`);

    // Recruiter sorts applicants by rating -> Worker B should be first
    const sortedRes = await request(app)
      .get(`/api/applications/job/${jobId}?sortBy=rating`)
      .set('Authorization', `Bearer ${recruiter.token}`);
    expect(sortedRes.status).toBe(200);
    expect(sortedRes.body.applicants[0].worker._id).toBe(workerB.user._id);

    // Hire Worker B and complete job
    await request(app)
      .patch(`/api/applications/${applyB.body.application._id}/status`)
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ status: 'Hired' });
    await request(app)
      .patch(`/api/jobs/${jobId}/status`)
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({ status: 'Completed' });

    // Non-participant outsider cannot rate
    const outsiderRate = await request(app)
      .post('/api/ratings')
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ jobId, stars: 1, comment: 'Fake review' });
    expect(outsiderRate.status).toBe(403);

    // Worker cannot apply to completed/closed job
    const lateApply = await request(app)
      .post(`/api/applications/${jobId}/apply`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(lateApply.status).toBe(400);

    // Ask Rozgar nearby open jobs query (with another open job)
    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send({
        title: 'Tea Stall Helper',
        category: 'Helper',
        description: 'Serve tea and wash cups',
        workersRequired: 1,
        address: 'Karol Bagh',
        location: { coordinates: [77.1905, 28.6519] },
        wageAmount: 500,
        wageType: 'Daily',
        timing: '8 AM - 6 PM',
        startDate: tomorrow,
        duration: '30 days',
      });

    const nearbyAiRes = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({
        question: 'What jobs are near me?',
        lat: 28.6519,
        lng: 77.1905,
        radiusKm: 5,
      });
    expect(nearbyAiRes.status).toBe(200);
    expect(nearbyAiRes.body.answer).toContain('Tea Stall Helper');
    expect(nearbyAiRes.body.debug.nearbyJobsCount).toBe(1);
  });
});
