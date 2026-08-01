import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import ApiError from '../utils/apiError.js';
import { REFRESH_COOKIE } from '../config/constants.js';

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Rough ms conversion for cookie maxAge — accepts 30d / 15m / 3600 style. */
export function durationToMs(value, fallback = 30 * 24 * 60 * 60 * 1000) {
  if (!value) return fallback;
  const match = /^(\d+)\s*([smhd])?$/.exec(String(value).trim());
  if (!match) return fallback;
  const n = Number(match[1]);
  const unit = match[2] || 's';
  const factor = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit];
  return n * factor;
}

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, status: user.status, email: user.email },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES },
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshTokenSignature(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

/**
 * Issue a refresh token and persist only its SHA-256 hash, so a database
 * leak cannot be replayed. Returns the raw token for the client.
 */
export async function issueRefreshToken(user, { userAgent = '', ip = '' } = {}) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: String(user._id), jti }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES,
  });
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + durationToMs(env.JWT_REFRESH_EXPIRES)),
    userAgent: String(userAgent).slice(0, 300),
    ip,
  });
  return token;
}

/** Access + refresh pair. */
export async function issueTokens(user, context = {}) {
  const accessToken = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user, context);
  return { accessToken, refreshToken };
}

/**
 * Rotate: verify signature, ensure the stored hash exists and is live, revoke it
 * and hand back a brand new pair. Re-use of a revoked token revokes the family.
 */
export async function rotateRefreshToken(rawToken, context = {}) {
  if (!rawToken) throw ApiError.unauthenticated('No refresh token supplied.');

  let payload;
  try {
    payload = verifyRefreshTokenSignature(rawToken);
  } catch {
    throw ApiError.unauthenticated('Your session has expired. Please sign in again.');
  }

  const tokenHash = hash(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });
  if (!stored) throw ApiError.unauthenticated('Your session has expired. Please sign in again.');

  if (stored.revokedAt) {
    // Token re-use detected — nuke every live token for this user.
    await RefreshToken.updateMany({ userId: stored.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw ApiError.unauthenticated('Your session has expired. Please sign in again.');
  }
  if (stored.expiresAt.getTime() < Date.now()) {
    throw ApiError.unauthenticated('Your session has expired. Please sign in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthenticated('Your session is no longer valid.');

  const accessToken = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user, context);

  stored.revokedAt = new Date();
  stored.replacedByHash = hash(refreshToken);
  await stored.save();

  return { user, accessToken, refreshToken };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return false;
  const result = await RefreshToken.updateOne(
    { tokenHash: hash(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  return result.modifiedCount > 0;
}

export async function revokeAllForUser(userId) {
  await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

/** Single place that knows how the refresh cookie is written/cleared. */
export function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    maxAge: durationToMs(env.JWT_REFRESH_EXPIRES),
    path: '/',
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
  });
}

export function readRefreshToken(req) {
  return req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken || null;
}

/** Password-reset token: random 32 bytes, only the hash is stored. */
export function createResetToken() {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, tokenHash: hash(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) };
}

export const hashToken = hash;

export default {
  signAccessToken,
  verifyAccessToken,
  issueTokens,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllForUser,
  setRefreshCookie,
  clearRefreshCookie,
  readRefreshToken,
  createResetToken,
  hashToken,
  durationToMs,
};
