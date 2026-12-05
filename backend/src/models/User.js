import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      match: /^[6-9]\d{9}$/,
    },
    role: {
      type: String,
      required: true,
      enum: ['worker', 'recruiter'],
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    profile: {
      bio: { type: String, trim: true, maxlength: 400, default: '' },
      skills: [{ type: String, trim: true, maxlength: 50 }],
      preferredCategories: [{ type: String, trim: true, maxlength: 50 }],
      experienceYears: { type: Number, min: 0, max: 60, default: 0 },
      areaName: { type: String, trim: true, maxlength: 120, default: '' },
      city: { type: String, trim: true, maxlength: 80, default: '' },
      businessName: { type: String, trim: true, maxlength: 120, default: '' },
      language: { type: String, enum: ['en', 'hi'], default: 'en' },
      savedLocation: {
        type: {
          type: String,
          enum: ['Point'],
        },
        coordinates: {
          type: [Number],
          validate: {
            validator(val) {
              if (!val || val.length === 0) return true;
              return (
                val.length === 2 &&
                val[0] >= -180 &&
                val[0] <= 180 &&
                val[1] >= -90 &&
                val[1] <= 90
              );
            },
            message: 'Invalid coordinates [lng, lat]',
          },
        },
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON({ includePhone = false } = {}) {
  const obj = {
    _id: this._id,
    name: this.name,
    role: this.role,
    averageRating: this.averageRating,
    ratingCount: this.ratingCount,
    displayRating: this.ratingCount === 0 ? 'New' : Number(this.averageRating.toFixed(1)),
    profile: this.profile || {},
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
  if (includePhone) {
    obj.phone = this.phone;
  }
  return obj;
};

export const User = mongoose.model('User', userSchema);
