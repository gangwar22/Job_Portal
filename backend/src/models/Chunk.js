import mongoose from 'mongoose';

const chunkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      required: true,
      enum: ['application', 'rating', 'job_history', 'profile'],
    },
    sourceId: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

chunkSchema.index({ userId: 1, sourceType: 1, sourceId: 1 }, { unique: true });

export const Chunk = mongoose.model('Chunk', chunkSchema);
