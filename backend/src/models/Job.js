import mongoose from 'mongoose';

export const JOB_CATEGORIES = [
  'Cook',
  'Driver',
  'Cleaner',
  'Security Guard',
  'Helper',
  'Electrician',
  'Plumber',
  'Delivery',
  'Construction',
  'Domestic Help',
  'Other',
];

export const WAGE_TYPES = ['Daily', 'Hourly', 'Per Job'];
export const JOB_STATUSES = ['Open', 'In Progress', 'Completed', 'Closed'];

const jobSchema = new mongoose.Schema(
  {
    recruiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      required: true,
      enum: JOB_CATEGORIES,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(val) {
            return (
              Array.isArray(val) &&
              val.length === 2 &&
              typeof val[0] === 'number' &&
              typeof val[1] === 'number' &&
              val[0] >= -180 &&
              val[0] <= 180 &&
              val[1] >= -90 &&
              val[1] <= 90
            );
          },
          message: 'Location coordinates must be valid [longitude, latitude]',
        },
      },
    },
    wageAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    wageType: {
      type: String,
      required: true,
      enum: WAGE_TYPES,
    },
    timing: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    startDate: {
      type: Date,
      required: true,
    },
    duration: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    workersRequired: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
      default: 1,
    },
    requirements: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: 'Open',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

jobSchema.index({ location: '2dsphere' });

export const Job = mongoose.model('Job', jobSchema);
