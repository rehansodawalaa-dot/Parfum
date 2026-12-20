const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const authRoutes    = require('./routes/auth.routes');
const userRoutes    = require('./routes/user.routes');
const adminRoutes   = require('./routes/admin.routes');
const productRoutes = require('./routes/product.routes');
const orderRoutes   = require('./routes/order.routes');
const webhookRoutes = require('./routes/webhook.routes');
const reviewRoutes  = require('./routes/review.routes');
const wishlistRoutes = require('./routes/wishlist.routes');
const supportRoutes = require('./routes/support.routes');
const couponRoutes  = require('./routes/coupon.routes');
const uploadRoutes  = require('./routes/upload.routes');
const { errorHandler } = require('./middleware/error.middleware');

const app = express();

// Trust the first proxy hop (required on Hostinger/Vercel/Render so that
// express-rate-limit reads the real client IP from X-Forwarded-For instead of
// the shared proxy IP).
app.set('trust proxy', 1);

// -- Security headers ---------------------------------------------------------
app.use(helmet());

// -- CORS ---------------------------------------------------------------------
const ALLOWED_ORIGINS = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Razorpay webhooks)
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
  })
);

// -- Logging ------------------------------------------------------------------
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// -- Webhook route MUST come before express.json() so raw body is preserved ----
app.use('/api/webhooks', webhookRoutes);

// -- Body parsing -------------------------------------------------------------
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// -- Global rate limiter ------------------------------------------------------
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', globalLimiter);

// -- Auth rate limiter (stricter) ---------------------------------------------
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many auth attempts, please try again later.' },
});

// -- Routes -------------------------------------------------------------------
app.use('/api/auth',     authLimiter, authRoutes);
app.use('/api/users',    userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders',   orderRoutes);
app.use('/api/reviews',  reviewRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/support',  supportRoutes);
app.use('/api/admin',    adminRoutes);
app.use('/api/coupons',  couponRoutes);
app.use('/api/upload',   uploadRoutes);

// -- Health check -------------------------------------------------------------
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// -- 404 ----------------------------------------------------------------------
app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found' }));

// -- Global error handler -----------------------------------------------------
app.use(errorHandler);

module.exports = app;
