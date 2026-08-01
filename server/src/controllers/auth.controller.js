import { z } from 'zod';
import User from '../models/User.js';
import Setting from '../models/Setting.js';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import { ok, created } from '../utils/apiResponse.js';
import env from '../config/env.js';
import { ROLES, USER_STATUS } from '../config/constants.js';
import {
  issueTokens,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllForUser,
  setRefreshCookie,
  clearRefreshCookie,
  readRefreshToken,
  createResetToken,
  hashToken,
} from '../services/auth.service.js';
import { sendMail, templates } from '../services/mail.service.js';
import { logActivity } from '../services/activity.service.js';

const password = z.string().min(8, 'Password must be at least 8 characters').max(200);
const email = z.string().email('Enter a valid email address').toLowerCase();

export const schemas = {
  register: z.object({
    firstName: z.string().min(1, 'First name is required').max(80),
    lastName: z.string().max(80).optional().default(''),
    email,
    password,
    phone: z.string().max(30).optional().default(''),
    company: z.string().max(120).optional().default(''),
    reason: z.string().max(1000).optional().default(''),
  }),
  login: z.object({ email, password: z.string().min(1, 'Password is required') }),
  refresh: z.object({ refreshToken: z.string().optional() }).optional().default({}),
  updateMe: z.object({
    firstName: z.string().min(1).max(80).optional(),
    lastName: z.string().max(80).optional(),
    phone: z.string().max(30).optional(),
    company: z.string().max(120).optional(),
    defaultAddress: z.string().optional(),
  }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(10), password }),
  change: z.object({ currentPassword: z.string().min(1), newPassword: password }),
  address: z.object({
    label: z.string().max(40).optional().default('Home'),
    firstName: z.string().max(80).optional().default(''),
    lastName: z.string().max(80).optional().default(''),
    line1: z.string().min(1, 'Address line 1 is required').max(200),
    line2: z.string().max(200).optional().default(''),
    city: z.string().min(1, 'City is required').max(80),
    state: z.string().min(1, 'State is required').max(80),
    postalCode: z.string().min(4, 'Enter a valid postcode').max(12),
    country: z.string().length(2).optional().default('IN'),
    phone: z.string().max(30).optional().default(''),
    isDefault: z.boolean().optional().default(false),
  }),
};
schemas.addressPatch = schemas.address.partial();

/** Registration never issues tokens — the account starts life as `pending`. */
export const register = asyncHandler(async (req, res) => {
  const body = req.body;
  const existing = await User.findOne({ email: body.email });
  if (existing) throw ApiError.conflict('An account with that email already exists.');

  const settings = await Setting.getSingleton();
  const user = new User({
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    phone: body.phone,
    company: body.company,
    reason: body.reason,
    role: ROLES.CUSTOMER,
    status: settings.registrationApprovalRequired ? USER_STATUS.PENDING : USER_STATUS.APPROVED,
  });
  await user.setPassword(body.password);
  if (user.status === USER_STATUS.APPROVED) user.approvedAt = new Date();
  await user.save();

  await sendMail({ to: user.email, ...templates.registrationReceived(user, settings.registrationPendingMessage) }).catch(() => {});
  await logActivity({ action: 'customer.registered', entity: 'user', entityId: user._id, ip: req.ip });

  return created(res, {
    user: user.toPublic(),
    message: settings.registrationPendingMessage,
  });
});

/** Login always succeeds for a valid credential pair — the client routes on status. */
export const login = asyncHandler(async (req, res) => {
  const { email: address, password: plain } = req.body;
  const user = await User.findOne({ email: address }).select('+passwordHash');
  const valid = user ? await user.verifyPassword(plain) : false;
  // Generic message either way — never reveal whether the address exists.
  if (!user || !valid) throw ApiError.unauthenticated('Those details do not match our records.');

  user.lastLoginAt = new Date();
  await user.save();

  const { accessToken, refreshToken } = await issueTokens(user, { userAgent: req.headers['user-agent'], ip: req.ip });
  setRefreshCookie(res, refreshToken);

  return ok(res, { user: user.toPublic(), accessToken, refreshToken });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = readRefreshToken(req);
  const { user, accessToken, refreshToken } = await rotateRefreshToken(token, {
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  setRefreshCookie(res, refreshToken);
  return ok(res, { user: user.toPublic(), accessToken, refreshToken });
});

export const logout = asyncHandler(async (req, res) => {
  const token = readRefreshToken(req);
  await revokeRefreshToken(token);
  clearRefreshCookie(res);
  return ok(res, { message: 'Signed out.' });
});

export const me = asyncHandler(async (req, res) => ok(res, { user: req.user.toPublic() }));

export const updateMe = asyncHandler(async (req, res) => {
  const { firstName, lastName, phone, company, defaultAddress } = req.body;
  if (firstName !== undefined) req.user.firstName = firstName;
  if (lastName !== undefined) req.user.lastName = lastName;
  if (phone !== undefined) req.user.phone = phone;
  if (company !== undefined) req.user.company = company;
  if (defaultAddress !== undefined) {
    const address = req.user.addresses.id(defaultAddress);
    if (!address) throw ApiError.notFound('That address does not exist.');
    req.user.addresses.forEach((a) => {
      a.isDefault = String(a._id) === String(address._id);
    });
    req.user.defaultAddressId = address._id;
  }
  await req.user.save();
  return ok(res, { user: req.user.toPublic() });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const { token, tokenHash, expiresAt } = createResetToken();
    user.resetTokenHash = tokenHash;
    user.resetTokenExpiresAt = expiresAt;
    await user.save();
    const url = `${env.STOREFRONT_URL.replace(/\/+$/, '')}/reset-password?token=${token}`;
    await sendMail({ to: user.email, ...templates.passwordReset(user, url) }).catch(() => {});
  }
  // Always 200 — never leak whether the address is registered.
  return ok(res, { message: 'If that address is registered, a reset link is on its way.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const tokenHash = hashToken(req.body.token);
  const user = await User.findOne({ resetTokenHash: tokenHash }).select('+resetTokenHash +resetTokenExpiresAt +passwordHash');
  if (!user || !user.resetTokenExpiresAt || user.resetTokenExpiresAt.getTime() < Date.now()) {
    throw ApiError.validation('That reset link is invalid or has expired.');
  }
  await user.setPassword(req.body.password);
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  await user.save();
  await revokeAllForUser(user._id);
  return ok(res, { message: 'Your password has been updated. Please sign in.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  const valid = await user.verifyPassword(req.body.currentPassword);
  if (!valid) throw ApiError.validation('Your current password is not correct.', [{ field: 'currentPassword', message: 'Incorrect' }]);
  await user.setPassword(req.body.newPassword);
  await user.save();
  await revokeAllForUser(user._id);
  const { accessToken, refreshToken } = await issueTokens(user, { userAgent: req.headers['user-agent'], ip: req.ip });
  setRefreshCookie(res, refreshToken);
  return ok(res, { message: 'Password updated.', accessToken, refreshToken });
});

/* ----------------------------- addresses ----------------------------- */

export const listAddresses = asyncHandler(async (req, res) => ok(res, { addresses: req.user.toPublic().addresses }));

export const createAddress = asyncHandler(async (req, res) => {
  const address = req.body;
  const isFirst = req.user.addresses.length === 0;
  req.user.addresses.push(address);
  const saved = req.user.addresses[req.user.addresses.length - 1];
  if (address.isDefault || isFirst) {
    req.user.addresses.forEach((a) => {
      a.isDefault = String(a._id) === String(saved._id);
    });
    req.user.defaultAddressId = saved._id;
  }
  await req.user.save();
  return created(res, { addresses: req.user.toPublic().addresses, address: req.user.toPublic().addresses.find((a) => a.id === String(saved._id)) });
});

export const updateAddress = asyncHandler(async (req, res) => {
  const address = req.user.addresses.id(req.params.id);
  if (!address) throw ApiError.notFound('That address does not exist.');
  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined && key !== 'isDefault') address[key] = value;
  });
  if (req.body.isDefault) {
    req.user.addresses.forEach((a) => {
      a.isDefault = String(a._id) === String(address._id);
    });
    req.user.defaultAddressId = address._id;
  }
  await req.user.save();
  return ok(res, { addresses: req.user.toPublic().addresses });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const address = req.user.addresses.id(req.params.id);
  if (!address) throw ApiError.notFound('That address does not exist.');
  const wasDefault = String(req.user.defaultAddressId) === String(address._id);
  address.deleteOne();
  if (wasDefault) {
    const next = req.user.addresses[0];
    req.user.defaultAddressId = next ? next._id : null;
    if (next) next.isDefault = true;
  }
  await req.user.save();
  return ok(res, { addresses: req.user.toPublic().addresses });
});

export const setDefaultAddress = asyncHandler(async (req, res) => {
  const address = req.user.addresses.id(req.params.id);
  if (!address) throw ApiError.notFound('That address does not exist.');
  req.user.addresses.forEach((a) => {
    a.isDefault = String(a._id) === String(address._id);
  });
  req.user.defaultAddressId = address._id;
  await req.user.save();
  return ok(res, { addresses: req.user.toPublic().addresses });
});

export default {
  schemas,
  register,
  login,
  refresh,
  logout,
  me,
  updateMe,
  forgotPassword,
  resetPassword,
  changePassword,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
