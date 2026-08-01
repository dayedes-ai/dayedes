import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb, api, makeUser, signIn, bearer, seedCatalogue, authedAdmin } from './helpers.js';
import { USER_STATUS, ROLES } from '../src/config/constants.js';
import Setting from '../src/models/Setting.js';

beforeAll(async () => {
  await startDb();
});
afterAll(async () => {
  await stopDb();
});
beforeEach(async () => {
  await resetDb();
  await Setting.getSingleton();
});

describe('registration', () => {
  it('creates a pending customer and issues no tokens', async () => {
    const res = await api().post('/api/auth/register').send({
      firstName: 'Ananya',
      lastName: 'Krishnan',
      email: 'ananya@example.com',
      password: 'Password123!',
      reason: 'A friend wears the trouser.',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.status).toBe(USER_STATUS.PENDING);
    expect(res.body.data.user.role).toBe(ROLES.CUSTOMER);
    expect(res.body.data.message).toContain('client team');
    expect(res.body.data.accessToken).toBeUndefined();
    expect(res.body.data.refreshToken).toBeUndefined();
  });

  it('rejects a duplicate email with CONFLICT', async () => {
    await makeUser({ email: 'dupe@example.com' });
    const res = await api().post('/api/auth/register').send({
      firstName: 'Dupe',
      email: 'dupe@example.com',
      password: 'Password123!',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('reports field-level validation errors', async () => {
    const res = await api().post('/api/auth/register').send({ email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.field)).toEqual(expect.arrayContaining(['email', 'password', 'firstName']));
  });
});

describe('login and session', () => {
  it('issues tokens for a pending account (the client routes on status)', async () => {
    const { user, password } = await makeUser({ status: USER_STATUS.PENDING });
    const { res } = await signIn(api(), user.email, password);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.status).toBe(USER_STATUS.PENDING);
  });

  it('gives a generic error for a bad password', async () => {
    const { user } = await makeUser();
    const res = await api().post('/api/auth/login').send({ email: user.email, password: 'WrongPassword1!' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(res.body.error.message).not.toMatch(/password/i);
  });

  it('returns the signed-in user from /me', async () => {
    const { user, password } = await makeUser();
    const { accessToken } = await signIn(api(), user.email, password);
    const res = await api().get('/api/auth/me').set(bearer(accessToken));
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email);
  });

  it('rotates refresh tokens and revokes the used one', async () => {
    const { user, password } = await makeUser();
    const { refreshToken } = await signIn(api(), user.email, password);

    const rotated = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.refreshToken).not.toBe(refreshToken);

    const replayed = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(replayed.status).toBe(401);

    // Re-use invalidates the whole family, including the rotated token.
    const afterReuse = await api().post('/api/auth/refresh').send({ refreshToken: rotated.body.data.refreshToken });
    expect(afterReuse.status).toBe(401);
  });

  it('revokes the refresh token on logout', async () => {
    const { user, password } = await makeUser();
    const { refreshToken } = await signIn(api(), user.email, password);
    await api().post('/api/auth/logout').send({ refreshToken });
    const res = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(res.status).toBe(401);
  });
});

describe('approval gate', () => {
  beforeEach(async () => {
    await seedCatalogue();
  });

  const gatedRoutes = ['/api/products', '/api/cart', '/api/categories', '/api/collections'];

  it('blocks a pending customer with PENDING_APPROVAL', async () => {
    const { user, password } = await makeUser({ status: USER_STATUS.PENDING });
    const { accessToken } = await signIn(api(), user.email, password);
    for (const route of gatedRoutes) {
      const res = await api().get(route).set(bearer(accessToken));
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PENDING_APPROVAL');
    }
  });

  it('blocks a rejected customer with REJECTED and shows the reason', async () => {
    const { user, password } = await makeUser({ status: USER_STATUS.REJECTED });
    user.rejectionReason = 'Wholesale enquiry';
    await user.save();
    const { accessToken } = await signIn(api(), user.email, password);
    const res = await api().get('/api/products').set(bearer(accessToken));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('REJECTED');
    expect(res.body.error.message).toBe('Wholesale enquiry');
  });

  it('blocks a suspended customer', async () => {
    const { user, password } = await makeUser({ status: USER_STATUS.SUSPENDED });
    const { accessToken } = await signIn(api(), user.email, password);
    const res = await api().get('/api/products').set(bearer(accessToken));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUSPENDED');
  });

  it('lets an approved customer through', async () => {
    const { user, password } = await makeUser({ status: USER_STATUS.APPROVED });
    const { accessToken } = await signIn(api(), user.email, password);
    const res = await api().get('/api/products').set(bearer(accessToken));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects anonymous access with UNAUTHENTICATED', async () => {
    const res = await api().get('/api/products');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('lets staff bypass the gate entirely', async () => {
    const { accessToken } = await authedAdmin();
    const res = await api().get('/api/products').set(bearer(accessToken));
    expect(res.status).toBe(200);
  });
});

describe('approvals and permissions', () => {
  it('approves a pending customer and opens the catalogue', async () => {
    const { user, password } = await makeUser({ status: USER_STATUS.PENDING });
    const { accessToken: adminToken } = await authedAdmin();
    const { accessToken: customerToken } = await signIn(api(), user.email, password);

    const blocked = await api().get('/api/products').set(bearer(customerToken));
    expect(blocked.status).toBe(403);

    const approve = await api().post(`/api/admin/customers/${user._id}/approve`).set(bearer(adminToken)).send({ note: 'Known client' });
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe(USER_STATUS.APPROVED);

    const allowed = await api().get('/api/products').set(bearer(customerToken));
    expect(allowed.status).toBe(200);
  });

  it('keeps customers out of the admin API', async () => {
    const { user, password } = await makeUser();
    const { accessToken } = await signIn(api(), user.email, password);
    const res = await api().get('/api/admin/dashboard').set(bearer(accessToken));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces granular permissions on staff', async () => {
    const { user, password } = await makeUser({
      role: ROLES.STAFF,
      permissions: ['orders.read'],
      email: 'staff-limited@dayedes.com',
    });
    const { accessToken } = await signIn(api(), user.email, password);

    const allowed = await api().get('/api/admin/orders').set(bearer(accessToken));
    expect(allowed.status).toBe(200);

    const denied = await api()
      .post('/api/admin/products')
      .set(bearer(accessToken))
      .send({ title: 'Nope', variants: [{ price: 100000 }] });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
  });
});

describe('password lifecycle', () => {
  it('always answers 200 to forgot-password', async () => {
    const res = await api().post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });
    expect(res.status).toBe(200);
    expect(res.body.data.message).toMatch(/if that address/i);
  });

  it('changes a password and invalidates old sessions', async () => {
    const { user, password } = await makeUser();
    const { accessToken, refreshToken } = await signIn(api(), user.email, password);

    const res = await api()
      .post('/api/auth/change-password')
      .set(bearer(accessToken))
      .send({ currentPassword: password, newPassword: 'BrandNewPass1!' });
    expect(res.status).toBe(200);

    const oldToken = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(oldToken.status).toBe(401);

    const relogin = await api().post('/api/auth/login').send({ email: user.email, password: 'BrandNewPass1!' });
    expect(relogin.status).toBe(200);
  });
});

describe('addresses', () => {
  it('creates, defaults and deletes addresses', async () => {
    const { user, password } = await makeUser();
    const { accessToken } = await signIn(api(), user.email, password);
    const payload = {
      label: 'Home',
      line1: '14 Sassoon Dock Lane',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400005',
    };

    const first = await api().post('/api/auth/addresses').set(bearer(accessToken)).send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.addresses[0].isDefault).toBe(true);

    const second = await api()
      .post('/api/auth/addresses')
      .set(bearer(accessToken))
      .send({ ...payload, label: 'Studio', line1: '2 Colaba Causeway' });
    expect(second.body.data.addresses).toHaveLength(2);

    const secondId = second.body.data.addresses.find((a) => a.label === 'Studio').id;
    const madeDefault = await api().post(`/api/auth/addresses/${secondId}/default`).set(bearer(accessToken));
    expect(madeDefault.body.data.addresses.find((a) => a.id === secondId).isDefault).toBe(true);

    const removed = await api().delete(`/api/auth/addresses/${secondId}`).set(bearer(accessToken));
    expect(removed.body.data.addresses).toHaveLength(1);
  });
});

describe('health', () => {
  it('reports service status', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.s3).toBe('disabled');
    expect(res.body.data.razorpay).toBe('disabled');
    expect(res.body.data.db).toBe('connected');
  });
});
