import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    debugLogs: [
      {
        query: String,
        intent: String,
        retrievedChunks: [
          {
            chunkId: String,
            sourceType: String,
            text: String,
            vectorScore: Number,
            rerankScore: Number,
          },
        ],
        nearbyJobsCount: { type: Number, default: 0 },
        nearbyJobs: [
          {
            jobId: String,
            title: String,
            wageAmount: Number,
            wageType: String,
            distanceMeters: Number,
          },
        ],
        fallbackUsed: { type: Boolean, default: false },
        provider: String,
        model: String,
        embeddingModel: String,
        topK: Number,
        finalTopK: Number,
        latencyMs: Number,
        answer: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Conversation = mongoose.model('Conversation', conversationSchema);
