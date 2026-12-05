import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Rating } from '../models/Rating.js';
import { Chunk } from '../models/Chunk.js';
import { Conversation } from '../models/Conversation.js';
import { reindexUserChunks } from '../services/ragService.js';

async function seed() {
  await connectDB();
  console.info('Connected to MongoDB. Clearing existing collections...');

  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Application.deleteMany({}),
    Rating.deleteMany({}),
    Chunk.deleteMany({}),
    Conversation.deleteMany({}),
  ]);

  const futureDate = (daysAhead) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d;
  };

  // Coordinates centered around Connaught Place / Central Delhi (28.6315, 77.2167)
  const workers = await User.create([
    {
      name: 'Ramesh Kumar',
      phone: '9876543210',
      role: 'worker',
      averageRating: 4.8,
      ratingCount: 2,
      profile: {
        bio: 'Experienced cook and kitchen helper with 6 years in North Indian dhabas and family kitchens.',
        skills: ['North Indian Cooking', 'Tandoor', 'Kitchen Cleaning'],
        preferredCategories: ['Cook', 'Helper'],
        experienceYears: 6,
        areaName: 'Karol Bagh',
        city: 'New Delhi',
        language: 'en',
        savedLocation: { type: 'Point', coordinates: [77.1905, 28.6519] },
      },
    },
    {
      name: 'Sunita Devi',
      phone: '9876543211',
      role: 'worker',
      averageRating: 4.5,
      ratingCount: 1,
      profile: {
        bio: 'Reliable domestic help and housekeeping specialist.',
        skills: ['House Cleaning', 'Utensil Washing', 'Laundry'],
        preferredCategories: ['Cleaner', 'Domestic Help'],
        experienceYears: 4,
        areaName: 'Patel Nagar',
        city: 'New Delhi',
        language: 'hi',
        savedLocation: { type: 'Point', coordinates: [77.1700, 28.6500] },
      },
    },
    {
      name: 'Vikram Singh',
      phone: '9876543212',
      role: 'worker',
      averageRating: 0,
      ratingCount: 0,
      profile: {
        bio: 'Licensed commercial and personal car driver.',
        skills: ['LMV Driving', 'Delivery', 'Route Navigation'],
        preferredCategories: ['Driver', 'Delivery'],
        experienceYears: 3,
        areaName: 'Paharganj',
        city: 'New Delhi',
        language: 'en',
        savedLocation: { type: 'Point', coordinates: [77.2130, 28.6440] },
      },
    },
  ]);

  const recruiters = await User.create([
    {
      name: 'Rajesh Sharma',
      phone: '9876543220',
      role: 'recruiter',
      averageRating: 4.7,
      ratingCount: 2,
      profile: {
        businessName: 'Sharma Dhaba & Tiffin',
        bio: 'Family-run restaurant near Connaught Place hiring kitchen and delivery staff.',
        areaName: 'Connaught Place',
        city: 'New Delhi',
        language: 'en',
      },
    },
    {
      name: 'Meera Gupta',
      phone: '9876543221',
      role: 'recruiter',
      averageRating: 4.5,
      ratingCount: 1,
      profile: {
        businessName: 'Gupta Hardware & Logistics',
        bio: 'Local hardware store and delivery contractor.',
        areaName: 'Karol Bagh',
        city: 'New Delhi',
        language: 'en',
      },
    },
  ]);

  const [ramesh, sunita, vikram] = workers;
  const [sharma, gupta] = recruiters;

  const jobs = await Job.create([
    {
      recruiter: sharma._id,
      title: 'Assistant Cook for Lunch & Dinner',
      category: 'Cook',
      description: 'Need an experienced cook to prepare dal, sabzi, and rotis for daily tiffin service.',
      address: 'Block B, Connaught Place, New Delhi',
      location: { type: 'Point', coordinates: [77.2167, 28.6315] }, // ~3.4 km from Karol Bagh
      wageAmount: 700,
      wageType: 'Daily',
      timing: '9:00 AM - 6:00 PM',
      startDate: futureDate(1),
      duration: '30 days',
      workersRequired: 2,
      requirements: 'Must maintain kitchen hygiene. Lunch provided.',
      status: 'Open',
    },
    {
      recruiter: gupta._id,
      title: 'Shop Helper & Loader',
      category: 'Helper',
      description: 'Assist customers, pack hardware items, and load local delivery vans.',
      address: 'Ajmal Khan Road, Karol Bagh, New Delhi',
      location: { type: 'Point', coordinates: [77.1912, 28.6502] }, // ~0.2 km from Karol Bagh
      wageAmount: 550,
      wageType: 'Daily',
      timing: '10:00 AM - 7:00 PM',
      startDate: futureDate(2),
      duration: 'Ongoing',
      workersRequired: 1,
      requirements: 'Physically fit, polite with customers.',
      status: 'Open',
    },
    {
      recruiter: sharma._id,
      title: 'Morning Kitchen Cleaner',
      category: 'Cleaner',
      description: 'Deep cleaning of kitchen counters, dining tables, and dishwashing.',
      address: 'Outer Circle, Connaught Place, New Delhi',
      location: { type: 'Point', coordinates: [77.2195, 28.6330] },
      wageAmount: 120,
      wageType: 'Hourly',
      timing: '7:00 AM - 11:00 AM',
      startDate: futureDate(1),
      duration: '15 days',
      workersRequired: 1,
      requirements: 'Punctual morning arrival.',
      status: 'Open',
    },
    {
      recruiter: gupta._id,
      title: 'Night Security Guard',
      category: 'Security Guard',
      description: 'Night shift security guard for warehouse gate and CCTV monitoring.',
      address: 'Patel Nagar Industrial Area, New Delhi',
      location: { type: 'Point', coordinates: [77.1680, 28.6525] }, // ~2.2 km from Karol Bagh
      wageAmount: 650,
      wageType: 'Daily',
      timing: '8:00 PM - 6:00 AM',
      startDate: futureDate(3),
      duration: '3 months',
      workersRequired: 1,
      requirements: 'Valid ID proof required.',
      status: 'Open',
    },
    {
      recruiter: gupta._id,
      title: 'Faraway Warehouse Driver (Noida)',
      category: 'Driver',
      description: 'Deliver supplies between Noida Sector 62 and Greater Noida.',
      address: 'Sector 62, Noida, UP',
      location: { type: 'Point', coordinates: [77.3649, 28.6279] }, // ~17 km from Karol Bagh (outside 10km)
      wageAmount: 950,
      wageType: 'Daily',
      timing: '8:00 AM - 5:00 PM',
      startDate: futureDate(2),
      duration: '1 month',
      workersRequired: 1,
      requirements: 'Commercial LMV license.',
      status: 'Open',
    },
    // Completed jobs for history & ratings
    {
      recruiter: sharma._id,
      title: 'Weekend Catering Cook',
      category: 'Cook',
      description: 'Cooked meals for a 100-guest family function.',
      address: 'Rajendra Place, New Delhi',
      location: { type: 'Point', coordinates: [77.1780, 28.6425] },
      wageAmount: 1200,
      wageType: 'Per Job',
      timing: '8:00 AM - 4:00 PM',
      startDate: futureDate(0),
      duration: '2 days',
      workersRequired: 1,
      status: 'Completed',
    },
    {
      recruiter: gupta._id,
      title: 'Diwali Stock Helper',
      category: 'Helper',
      description: 'Organized store inventory and helped with customer billing.',
      address: 'Karol Bagh Market, New Delhi',
      location: { type: 'Point', coordinates: [77.1900, 28.6510] },
      wageAmount: 600,
      wageType: 'Daily',
      timing: '10:00 AM - 8:00 PM',
      startDate: futureDate(0),
      duration: '5 days',
      workersRequired: 1,
      status: 'Completed',
    },
  ]);

  const [cookJob, helperJob, cleanerJob, guardJob, _farJob, completedCookJob, completedHelperJob] = jobs;

  await Application.create([
    { job: cookJob._id, worker: ramesh._id, status: 'Shortlisted' },
    { job: helperJob._id, worker: ramesh._id, status: 'Applied' },
    { job: cleanerJob._id, worker: sunita._id, status: 'Shortlisted' },
    { job: guardJob._id, worker: vikram._id, status: 'Applied' },
    { job: completedCookJob._id, worker: ramesh._id, status: 'Completed' },
    { job: completedHelperJob._id, worker: ramesh._id, status: 'Completed' },
    { job: completedHelperJob._id, worker: sunita._id, status: 'Completed' },
  ]);

  await Rating.create([
    {
      job: completedCookJob._id,
      fromUser: sharma._id,
      toUser: ramesh._id,
      stars: 5,
      comment: 'Excellent cooking speed and very clean kitchen habits.',
    },
    {
      job: completedCookJob._id,
      fromUser: ramesh._id,
      toUser: sharma._id,
      stars: 5,
      comment: 'Paid full wages immediately after work.',
    },
    {
      job: completedHelperJob._id,
      fromUser: gupta._id,
      toUser: ramesh._id,
      stars: 5,
      comment: 'Very reliable and polite with customers.',
    },
    {
      job: completedHelperJob._id,
      fromUser: ramesh._id,
      toUser: gupta._id,
      stars: 4,
      comment: 'Clear instructions and friendly shop owner.',
    },
  ]);

  // Index RAG chunks for all seeded users
  for (const user of [...workers, ...recruiters]) {
    await reindexUserChunks(user._id);
  }

  console.info('Seed complete!');
  console.info('Demo Accounts (use OTP_PROVIDER=demo to see OTP in UI/response):');
  console.info('  Worker 1: 9876543210 (Ramesh Kumar)');
  console.info('  Worker 2: 9876543211 (Sunita Devi)');
  console.info('  Worker 3: 9876543212 (Vikram Singh)');
  console.info('  Recruiter 1: 9876543220 (Rajesh Sharma - Sharma Dhaba)');
  console.info('  Recruiter 2: 9876543221 (Meera Gupta - Gupta Hardware)');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
