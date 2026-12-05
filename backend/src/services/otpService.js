import crypto from 'crypto';
import { env } from '../config/env.js';
import { OtpSession } from '../models/OtpSession.js';
import { AppError } from '../middleware/errorHandler.js';

function hashOtp(phone, otp) {
  return crypto.createHash('sha256').update(`${phone}:${otp}`).digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function deliverOtpViaProvider(phone, otp) {
  if (env.otpProvider === 'twilio' && env.twilioAccountSid && env.twilioAuthToken && env.twilioFromNumber) {
    const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
    const body = new URLSearchParams({
      To: `+91${phone}`,
      From: env.twilioFromNumber,
      Body: `Your Rozgar verification code is ${otp}. Valid for ${env.otpExpiryMinutes} minutes.`,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new AppError(`Failed to deliver OTP via SMS provider: ${errText}`, 502);
    }
    return { delivered: true, provider: 'twilio' };
  }

  if (env.otpProvider === 'msg91' && env.msg91AuthKey && env.msg91TemplateId) {
    const res = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: env.msg91AuthKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: env.msg91TemplateId,
        mobile: `91${phone}`,
        otp,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new AppError(`Failed to deliver OTP via MSG91: ${errText}`, 502);
    }
    return { delivered: true, provider: 'msg91' };
  }

  // Demo / development mode
  if (env.nodeEnv !== 'test') {
    console.info(`[Rozgar OTP] Phone: +91${phone} | OTP: ${otp}`);
  }
  return { delivered: true, provider: 'demo', demoOtp: otp };
}

export async function createAndSendOtp(phone) {
  const existing = await OtpSession.findOne({ phone }).sort({ createdAt: -1 });
  const now = new Date();

  if (existing && !existing.verified) {
    const elapsedSeconds = (now.getTime() - existing.lastSentAt.getTime()) / 1000;
    if (elapsedSeconds < env.otpResendCooldownSeconds) {
      const retryAfter = Math.ceil(env.otpResendCooldownSeconds - elapsedSeconds);
      throw new AppError(
        `Please wait ${retryAfter}s before requesting another OTP.`,
        429,
        'OTP_COOLDOWN'
      );
    }
  }

  const otp = generateSixDigitOtp();
  const expiresAt = new Date(now.getTime() + env.otpExpiryMinutes * 60 * 1000);

  await OtpSession.deleteMany({ phone });
  await OtpSession.create({
    phone,
    otpHash: hashOtp(phone, otp),
    expiresAt,
    lastSentAt: now,
    attempts: 0,
    verified: false,
  });

  const delivery = await deliverOtpViaProvider(phone, otp);

  const result = {
    message: 'OTP sent successfully',
    expiresInSeconds: env.otpExpiryMinutes * 60,
    resendCooldownSeconds: env.otpResendCooldownSeconds,
    provider: delivery.provider,
  };

  // Expose demoOtp only when not in production and using demo provider
  if (!env.isProduction && delivery.provider === 'demo') {
    result.demoOtp = delivery.demoOtp;
  }

  return result;
}

export async function verifyOtpCode(phone, otp) {
  const session = await OtpSession.findOne({ phone, verified: false }).sort({ createdAt: -1 });

  if (!session) {
    throw new AppError('No active OTP found. Please request a new OTP.', 400, 'OTP_NOT_FOUND');
  }

  if (session.expiresAt.getTime() < Date.now()) {
    await OtpSession.deleteOne({ _id: session._id });
    throw new AppError('OTP has expired. Please request a new OTP.', 400, 'OTP_EXPIRED');
  }

  if (session.attempts >= 5) {
    await OtpSession.deleteOne({ _id: session._id });
    throw new AppError('Too many invalid OTP attempts. Please request a new OTP.', 429, 'OTP_LOCKED');
  }

  const incomingHash = hashOtp(phone, String(otp).trim());
  if (incomingHash !== session.otpHash) {
    session.attempts += 1;
    await session.save();
    throw new AppError('Invalid OTP. Please check and try again.', 400, 'OTP_INVALID');
  }

  session.verified = true;
  await session.save();
  return true;
}
