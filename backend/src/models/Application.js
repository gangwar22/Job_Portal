import mongoose from 'mongoose';

export const APPLICATION_STATUSES = [
  'Applied',
  'Shortlisted',
  'Rejected',
  'Hired',
  'Completed',
];

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
      index: true,
    },
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'Applied',
      index: true,
    },
  },
  {
    timestamps: { createdAt: 'appliedAt', updatedAt: 'updatedAt' },
  }
);

applicationSchema.index({ job: 1, worker: 1 }, { unique: true });

export const Application = mongoose.model('Application', applicationSchema);
