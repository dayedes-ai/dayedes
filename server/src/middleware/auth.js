import ApiError from '../utils/apiError.js';
import asyncHandler from './asyncHandler.js';
import { verifyAccessToken } from '../services/auth.service.js';
import User from '../models/User.js';
import { ELEVATED_ROLES, ROLES, STAFF_ROLES, USER_STATUS } from '../config/constants.js';

function readBearer(req) {
  const header = req.headers.authorization || '';
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return null;
}

async function loadUser(req) {
  const token = readBearer(req);
  if (!token) return null;
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthenticated('Your session has expired. Please sign in again.');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthenticated('Your session is no longer valid.');
  req.user = user;
  req.auth = payload;
  return user;
}

/** Hard gate — 401 when there is no valid bearer token. */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const user = await loadUser(req);
  if (!user) throw ApiError.unauthenticated('Please sign in to continue.');
  next();
});

/** Attaches req.user when a token is present, but never rejects. */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  try {
    await loadUser(req);
  } catch {
    req.user = undefined;
  }
  next();
});

/** Role gate. Pass a single role or an array. */
export const requireRole = (...roles) => {
  const allowed = roles.flat();
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthenticated('Please sign in to continue.'));
    if (!allowed.includes(req.user.role)) {
      return next(ApiError.forbidden('Your account does not have access to this area.'));
    }
    return next();
  };
};

/** Staff, admin or superadmin. */
export const requireStaff = requireRole(STAFF_ROLES);

/**
 * Granular permission gate. admin/superadmin implicitly hold every permission;
 * staff must carry the key on user.permissions[].
 */
export const requirePermission = (...permissions) => {
  const needed = permissions.flat();
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthenticated('Please sign in to continue.'));
    if (req.user.role === ROLES.CUSTOMER) {
      return next(ApiError.forbidden('Your account does not have access to this area.'));
    }
    if (ELEVATED_ROLES.includes(req.user.role)) return next();
    const held = req.user.permissions || [];
    if (needed.every((p) => held.includes(p))) return next();
    return next(ApiError.forbidden(`Missing permission: ${needed.join(', ')}`));
  };
};

/**
 * The storefront approval gate. Staff bypass entirely; customers must be
 * `approved` or they get the specific status code the client routes on.
 */
export const requireApprovedCustomer = (req, _res, next) => {
  const user = req.user;
  if (!user) return next(ApiError.unauthenticated('Please sign in to continue.'));
  if (STAFF_ROLES.includes(user.role)) return next();

  switch (user.status) {
    case USER_STATUS.APPROVED:
      return next();
    case USER_STATUS.PENDING:
      return next(
        new ApiError('PENDING_APPROVAL', 'Your account is awaiting approval. Our client team reviews every application by hand.'),
      );
    case USER_STATUS.REJECTED:
      return next(
        new ApiError('REJECTED', user.rejectionReason || 'Your application was not approved. Please contact our client team.'),
      );
    case USER_STATUS.SUSPENDED:
      return next(new ApiError('SUSPENDED', 'Your account has been suspended. Please contact our client team.'));
    default:
      return next(ApiError.forbidden('Your account cannot access the store right now.'));
  }
};

/** Convenience: signed in AND approved. */
export const requireApproved = [requireAuth, requireApprovedCustomer];

export default {
  requireAuth,
  optionalAuth,
  requireRole,
  requireStaff,
  requirePermission,
  requireApprovedCustomer,
  requireApproved,
};
