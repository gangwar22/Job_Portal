import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      type: 'access',
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      type: 'refresh',
      jti: crypto.randomUUID(),
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

export function signRegistrationToken(phone) {
  return jwt.sign(
    {
      phone,
      type: 'registration',
    },
    env.jwtSecret,
    { expiresIn: '15m' }
  );
}

export function verifyRegistrationToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  if (payload.type !== 'registration' || !payload.phone) {
    throw new Error('Invalid registration token');
  }
  return payload.phone;
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

    if (!bearerToken) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(bearerToken, env.jwtSecret);
    if (decoded.type !== 'access' || !decoded.sub) {
      return res.status(401).json({ message: 'Invalid access token' });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}
