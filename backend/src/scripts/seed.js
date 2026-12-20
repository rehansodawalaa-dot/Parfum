/**
 * Database seeder — populates products and starter coupons, and bootstraps
 * the admin account.
 *
 * Usage:
 *   npm run seed                          # products + coupons (+ admin if env vars set)
 *   ADMIN_PASSWORD=... npm run seed       # also creates the admin user
 *
 * Reads MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD from backend/.env.
 * Product source of truth: src/data/products.json (snapshot of the catalogue).
 */
require('dotenv').config();

const path     = require('path');
const fs       = require('fs');
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const User     = require('../models/User');
const Product  = require('../models/Product');
const Coupon   = require('../models/Coupon');

const CATEGORIES     = ['men', 'women', 'unisex', 'premium'];
const FRAGRANCE_TYPES = ['woody', 'floral', 'citrus', 'oriental', 'fresh', 'aquatic'];

function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

function toProductDoc(p) {
  const doc = {
    name:          p.name,
    slug:          p.slug || slugify(p.name),
    brand:         p.brand,
    category:      p.category,
    fragranceType: p.fragranceType,
    price:         Number(p.price),
    originalPrice: Number(p.originalPrice ?? p.price),
    sizes:         Array.isArray(p.sizes) && p.sizes.length ? p.sizes : ['50ml', '100ml'],
    images:        p.images || [],
    notes:         p.notes || { top: [], middle: [], base: [] },
    description:   p.description || '',
    brandStory:    p.brandStory || '',
    rating:        Number(p.rating ?? 0),
    reviewCount:   Number(p.reviewCount ?? 0),
    isBestSeller:  Boolean(p.isBestSeller),
    isNew:         Boolean(p.isNew),
    isActive:      true,
    stock:         Number.isFinite(Number(p.stock)) ? Number(p.stock) : 100,
  };
  if (Array.isArray(p.sizePricing) && p.sizePricing.length) {
    doc.sizePricing = p.sizePricing;
  }
  return doc;
}

const STARTER_COUPONS = [
  {
    code:        'WELCOME10',
    description:  '10% off your first order (up to ₹1,000)',
    type:        'percent',
    value:       10,
    maxDiscount: 1000,
    minOrderValue: 0,
    usageLimit:  null,
    perUserLimit: 1,
    isActive:    true,
  },
  {
    code:        'FLAT500',
    description:  '₹500 off orders above ₹3,000',
    type:        'flat',
    value:       500,
    maxDiscount: null,
    minOrderValue: 3000,
    usageLimit:  null,
    perUserLimit: 1,
    isActive:    true,
  },
];

async function seedProducts() {
  const jsonPath = path.join(__dirname, '..', 'data', 'products.json');
  if (!fs.existsSync(jsonPath)) {
    console.warn('[Seed] src/data/products.json not found — skipping products.');
    return;
  }
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const products = Array.isArray(raw) ? raw : raw.products || [];

  let created = 0;
  let updated = 0;
  for (const p of products) {
    const doc = toProductDoc(p);
    if (!CATEGORIES.includes(doc.category)) {
      console.warn(`[Seed] Skipping "${doc.name}" — invalid category "${doc.category}".`);
      continue;
    }
    if (!FRAGRANCE_TYPES.includes(doc.fragranceType)) {
      console.warn(`[Seed] Skipping "${doc.name}" — invalid fragranceType "${doc.fragranceType}".`);
      continue;
    }
    const existing = await Product.findOne({ slug: doc.slug });
    if (existing) {
      Object.assign(existing, doc);
      await existing.save({ validateBeforeSave: false });
      updated += 1;
    } else {
      await Product.create(doc);
      created += 1;
    }
  }
  console.log(`[Seed] Products: ${created} created, ${updated} updated.`);
}

async function seedCoupons() {
  for (const c of STARTER_COUPONS) {
    const exists = await Coupon.findOne({ code: c.code });
    if (exists) {
      console.log(`[Seed] Coupon ${c.code} already exists — left untouched.`);
      continue;
    }
    await Coupon.create(c);
    console.log(`[Seed] Coupon ${c.code} created.`);
  }
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!email) {
    console.log('[Seed] ADMIN_EMAIL not set — skipping admin bootstrap.');
    return;
  }
  let password = process.env.ADMIN_PASSWORD || '';
  // Allow CLI override: npm run seed -- --admin-password Secret123
  const cliIdx = process.argv.indexOf('--admin-password');
  if (cliIdx !== -1 && process.argv[cliIdx + 1]) password = process.argv[cliIdx + 1];

  let user = await User.findOne({ email });
  if (!user) {
    if (!password) {
      console.log(`[Seed] No user with ${email} and no ADMIN_PASSWORD provided — admin not created.`);
      return;
    }
    user = await User.create({
      name:      'Store Admin',
      firstName:  'Store',
      lastName:   'Admin',
      email,
      password,
      role:      'admin',
    });
    user.referralCode = user.generateReferralCode();
    await user.save({ validateBeforeSave: false });
    console.log(`[Seed] Admin user created: ${email}`);
    return;
  }
  if (user.role !== 'admin') {
    user.role = 'admin';
    await user.save({ validateBeforeSave: false });
    console.log(`[Seed] Promoted existing user to admin: ${email}`);
  } else {
    console.log(`[Seed] Admin already configured: ${email}`);
  }
}

(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('[Seed] MONGODB_URI is not set.');
    process.exit(1);
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    console.log('[Seed] Connected to MongoDB.');
    await seedProducts();
    await seedCoupons();
    await seedAdmin();
  } catch (err) {
    console.error('[Seed] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
