import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Category from '../src/models/Category.js';
import Collection from '../src/models/Collection.js';
import Product from '../src/models/Product.js';
import Setting from '../src/models/Setting.js';
import { PERMISSION_KEYS, ROLES, USER_STATUS } from '../src/config/constants.js';

let memoryServer = null;

/**
 * vitest forks a process per test file, so a failed mongod download would be
 * retried (slowly) by every file. The first failure drops a marker in tmp and
 * the remaining files bail out immediately with a single actionable message.
 */
const DOWNLOAD_FAILURE_MARKER = path.join(os.tmpdir(), 'dayedes-mongod-unavailable');

export class MongoUnavailableError extends Error {
  constructor(cause) {
    super(
      'No MongoDB available for the integration suite. mongodb-memory-server could not ' +
        'download a mongod binary (offline or blocked egress). Start a local mongod and ' +
        're-run with MONGO_TEST_URI=mongodb://127.0.0.1:27017/dayedes-test npm test -w server',
    );
    this.name = 'MongoUnavailableError';
    this.cause = cause;
  }
}

/**
 * Everything runs against an in-memory MongoDB, so the suite is fully offline.
 * If MONGO_TEST_URI is exported (e.g. a local mongod or CI service container)
 * we use that instead and skip the download entirely.
 */
export async function startDb() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  let uri = process.env.MONGO_TEST_URI;
  if (!uri) {
    if (fs.existsSync(DOWNLOAD_FAILURE_MARKER)) throw new MongoUnavailableError();
    try {
      memoryServer = await MongoMemoryServer.create({ instance: { dbName: 'dayedes-test' } });
    } catch (error) {
      fs.writeFileSync(DOWNLOAD_FAILURE_MARKER, String(error?.message ?? error));
      throw new MongoUnavailableError(error);
    }
    uri = memoryServer.getUri();
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 20000 });
  return mongoose.connection;
}

export async function stopDb() {
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  memoryServer = null;
}

export async function resetDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

export const api = () => request(createApp());

export async function makeUser({
  email = `user${Date.now()}${Math.round(Math.random() * 1e6)}@example.com`,
  password = 'Password123!',
  role = ROLES.CUSTOMER,
  status = USER_STATUS.APPROVED,
  permissions = [],
  firstName = 'Test',
  lastName = 'User',
} = {}) {
  const user = new User({ email, role, status, permissions, firstName, lastName });
  await user.setPassword(password);
  if (status === USER_STATUS.APPROVED) user.approvedAt = new Date();
  await user.save();
  return { user, password };
}

/** Sign in through the real endpoint so token issuing is exercised too. */
export async function signIn(agent, email, password = 'Password123!') {
  const res = await agent.post('/api/auth/login').send({ email, password });
  return { accessToken: res.body?.data?.accessToken, refreshToken: res.body?.data?.refreshToken, res };
}

export async function authedCustomer(status = USER_STATUS.APPROVED) {
  const { user, password } = await makeUser({ status });
  const { accessToken } = await signIn(api(), user.email, password);
  return { user, accessToken };
}

export async function authedAdmin() {
  const { user, password } = await makeUser({
    role: ROLES.SUPERADMIN,
    status: USER_STATUS.APPROVED,
    permissions: PERMISSION_KEYS,
    email: `admin${Date.now()}${Math.round(Math.random() * 1e6)}@dayedes.com`,
  });
  const { accessToken } = await signIn(api(), user.email, password);
  return { user, accessToken };
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

/** A small but realistic catalogue: 2 categories, 1 collection, 3 products. */
export async function seedCatalogue() {
  await Setting.getSingleton();

  const dresses = await Category.create({ name: 'Dresses', slug: 'dresses', position: 1 });
  const knitwear = await Category.create({ name: 'Knitwear', slug: 'knitwear', position: 2 });
  const edit = await Collection.create({ name: 'The Atelier Edit', slug: 'the-atelier-edit' });

  const silk = await Product.create({
    title: 'Silk Column Dress',
    slug: 'silk-column-dress',
    handle: 'silk-column-dress',
    subtitle: 'Bias-cut mulberry silk',
    description: 'A fluid column in 22-momme mulberry silk.',
    status: 'published',
    category: dresses._id,
    collections: [edit._id],
    images: [{ url: 'https://images.unsplash.com/photo-1595777457583', alt: 'Silk Column Dress', position: 0, isPrimary: true }],
    tags: ['silk', 'ss26'],
    material: '100% mulberry silk',
    isFeatured: true,
    variants: [
      { sku: 'DYD-SCD-IND-S', title: 'Indigo / S', options: { Size: 'S', Colour: 'Indigo' }, price: 1850000, inventoryQuantity: 5, lowStockThreshold: 2 },
      { sku: 'DYD-SCD-IND-M', title: 'Indigo / M', options: { Size: 'M', Colour: 'Indigo' }, price: 1850000, inventoryQuantity: 2, lowStockThreshold: 2 },
      { sku: 'DYD-SCD-IVO-S', title: 'Ivory / S', options: { Size: 'S', Colour: 'Ivory' }, price: 1950000, inventoryQuantity: 0, lowStockThreshold: 2 },
    ],
  });

  const knit = await Product.create({
    title: 'Cashmere Crew Knit',
    slug: 'cashmere-crew-knit',
    handle: 'cashmere-crew-knit',
    status: 'published',
    category: knitwear._id,
    collections: [edit._id],
    images: [{ url: 'https://images.unsplash.com/photo-1469334031218', alt: 'Cashmere Crew Knit', position: 0, isPrimary: true }],
    tags: ['knitwear'],
    variants: [
      { sku: 'DYD-CCK-SAG-M', title: 'Sage / M', options: { Size: 'M', Colour: 'Sage' }, price: 850000, inventoryQuantity: 12, lowStockThreshold: 3 },
      { sku: 'DYD-CCK-SAG-L', title: 'Sage / L', options: { Size: 'L', Colour: 'Sage' }, price: 850000, inventoryQuantity: 9, lowStockThreshold: 3 },
    ],
  });

  const draft = await Product.create({
    title: 'Unreleased Coat',
    slug: 'unreleased-coat',
    handle: 'unreleased-coat',
    status: 'draft',
    category: knitwear._id,
    variants: [{ sku: 'DYD-UNC-INK-M', title: 'Ink / M', options: { Size: 'M', Colour: 'Ink' }, price: 3200000, inventoryQuantity: 4 }],
  });

  return { dresses, knitwear, edit, silk, knit, draft };
}
