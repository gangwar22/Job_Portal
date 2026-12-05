import express from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { createAndSendOtp, verifyOtpCode } from '../services/otpService.js';
import { indexUserProfileChunk } from '../services/ragService.js';
import {
  authenticate,
  hashToken,
  signAccessToken,
  signRefreshToken,
  signRegistrationToken,
  verifyRegistrationToken,
} from '../middleware/auth.js';
import { otpRequestLimiter, otpVerifyLimiter } from '../middleware/rateLimiter.js';
import { isValidIndianPhone, normalizeIndianPhone, sanitizeText } from '../utils/validators.js';

const router = express.Router();

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: env.isProduction ? 'none' : 'lax',
  secure: env.isProduction,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

async function issueAuthSession(user, res) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  const decodedRefresh = jwt.decode(refreshToken);
  const expiresAt = decodedRefresh?.exp
    ? new Date(decodedRefresh.exp * 1000)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt,
  });

  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

  return {
    accessToken,
    refreshToken,
    user: user.toSafeJSON({ includePhone: true }),
  };
}

// POST /api/auth/send-otp
router.post('/send-otp', otpRequestLimiter, async (req, res, next) => {
  try {
    const phone = normalizeIndianPhone(req.body?.phone);
    if (!isValidIndianPhone(phone)) {
      return res.status(400).json({
        message: 'Please enter a valid 10-digit Indian mobile number starting with 6-9.',
      });
    }

    const existingUser = await User.findOne({ phone }).select('_id role name');
    const otpResult = await createAndSendOtp(phone);

    res.json({
      ...otpResult,
      phone,
      isExistingUser: Boolean(existingUser),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', otpVerifyLimiter, async (req, res, next) => {
  try {
    const { otp, registrationToken, role, name } = req.body || {};

    let verifiedPhone = '';

    if (registrationToken) {
      try {
        verifiedPhone = verifyRegistrationToken(registrationToken);
      } catch {
        return res.status(401).json({ message: 'Registration session expired. Please verify OTP again.' });
      }
    } else {
      const phone = normalizeIndianPhone(req.body?.phone);
      if (!isValidIndianPhone(phone)) {
        return res.status(400).json({
          message: 'Please enter a valid 10-digit Indian mobile number.',
        });
      }
      if (!otp || !/^\d{6}$/.test(String(otp).trim())) {
        return res.status(400).json({ message: 'Please enter the 6-digit OTP.' });
      }
      await verifyOtpCode(phone, otp);
      verifiedPhone = phone;
    }

    const existingUser = await User.findOne({ phone: verifiedPhone });

    if (existingUser) {
      // Prevent duplicate registration if caller tried to register with a registrationToken
      if (registrationToken || (role && role !== existingUser.role)) {
        return res.status(409).json({
          message: `This mobile number is already registered as a ${existingUser.role}. One phone number can have only one account and one role.`,
        });
      }

      const session = await issueAuthSession(existingUser, res);
      return res.json({
        isNewUser: false,
        ...session,
      });
    }

    // New user: if name and role are not supplied yet, return registrationToken for Role Selection screen
    if (!role && !name) {
      return res.json({
        isNewUser: true,
        phone: verifiedPhone,
        registrationToken: signRegistrationToken(verifiedPhone),
      });
    }

    if (!['worker', 'recruiter'].includes(role)) {
      return res.status(400).json({ message: 'Please select a valid role: worker or recruiter.' });
    }

    const cleanName = sanitizeText(name, 80);
    if (cleanName.length < 2) {
      return res.status(400).json({ message: 'Please enter your full name (at least 2 characters).' });
    }

    const newUser = await User.create({
      name: cleanName,
      phone: verifiedPhone,
      role,
    });

    await indexUserProfileChunk(newUser._id);
    const session = await issueAuthSession(newUser, res);

    return res.status(201).json({
      isNewUser: false,
      created: true,
      ...session,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res, next) => {
  try {
    const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!incomingToken) {
      return res.status(401).json({ message: 'Refresh token required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(incomingToken, env.jwtRefreshSecret);
    } catch {
      return res.status(401).json({ message: 'Invalid or expired refresh token' });
    }

    const tokenDoc = await RefreshToken.findOne({
      tokenHash: hashToken(incomingToken),
      revoked: false,
    });

    if (!tokenDoc || tokenDoc.expiresAt.getTime() < Date.now()) {
      return res.status(401).json({ message: 'Refresh session expired. Please log in again.' });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ message: 'User account not found' });
    }

    // Rotate refresh token
    tokenDoc.revoked = true;
    await tokenDoc.save();

    const session = await issueAuthSession(user, res);
    res.json(session);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res, next) => {
  try {
    const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (incomingToken) {
      await RefreshToken.updateOne(
        { tokenHash: hashToken(incomingToken) },
        { $set: { revoked: true } }
      );
    }
    res.clearCookie('refreshToken', REFRESH_COOKIE_OPTIONS);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user.toSafeJSON({ includePhone: true }) });
});

export default router;
