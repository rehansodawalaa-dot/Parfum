const crypto = require('crypto');
const jwt  = require('jsonwebtoken');
const User = require('../models/User');
const { sendMail } = require('../config/mailer');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

/**
 * POST /api/auth/signup
 */
const signup = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, phoneNumber, country, referralCode } = req.body;

    // Derive full name from first + last
    const name = `${firstName} ${lastName}`.trim();

    // Check for existing email
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }

    // Check for existing phone (if provided)
    if (phoneNumber) {
      const existingPhone = await User.findOne({ phoneNumber });
      if (existingPhone) {
        return res.status(409).json({ success: false, message: 'Phone number already registered.' });
      }
    }

    const userData = { name, firstName, lastName, email, password, phoneNumber: phoneNumber || '', country: country || '' };

    // Handle referral
    if (referralCode) {
      const referrer = await User.findOne({ referralCode });
      if (referrer) {
        userData.referredBy = referrer._id;
        await User.findByIdAndUpdate(referrer._id, { $inc: { referralCount: 1 } });
      }
    }

    const user = await User.create(userData);

    // Generate referral code for new user
    user.referralCode = user.generateReferralCode();
    await user.save();

    const token = signToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: {
        id:           user._id,
        name:         user.name,
        firstName:    user.firstName,
        lastName:     user.lastName,
        email:        user.email,
        phoneNumber:  user.phoneNumber,
        country:      user.country,
        role:         user.role,
        referralCode: user.referralCode,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Explicitly select password (it's excluded by default)
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact support.' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
        referralCode: user.referralCode,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};

/**
 * POST /api/auth/forgot-password
 * Sends a password reset email with a time-limited token.
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    // Always respond with success to prevent email enumeration
    if (!user) {
      return res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
    }

    // Generate a raw token and store its hash
    const rawToken  = crypto.randomBytes(32).toString('hex');
    const hashToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken   = hashToken;
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${rawToken}`;

    await sendMail({
      to:      user.email,
      subject: 'Password Reset — J Raph Streach',
      html: `
        <div style="font-family:Inter,sans-serif;max-width:520px;margin:auto;padding:40px 24px;color:#0A0F0D;background:#F5F0E8;">
          <h2 style="font-family:Georgia,serif;font-weight:400;margin-bottom:8px;">Password Reset</h2>
          <p style="font-size:14px;color:#555;margin-bottom:24px;">
            We received a request to reset the password for your J Raph Streach account.
            Click the button below — the link expires in <strong>1 hour</strong>.
          </p>
          <a href="${resetUrl}"
             style="display:inline-block;background:#0A0F0D;color:#F5F0E8;text-decoration:none;
                    padding:12px 28px;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">
            Reset Password
          </a>
          <p style="font-size:12px;color:#999;margin-top:32px;">
            If you didn't request this, you can safely ignore this email.
            Your password will not change.
          </p>
          <hr style="border:none;border-top:1px solid #ddd;margin:32px 0;">
          <p style="font-size:11px;color:#bbb;">J Raph Streach · Luxury Perfumes</p>
        </div>
      `,
    });

    res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/reset-password/:token
 * Validates the reset token and updates the password.
 */
const resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (!password || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Both password fields are required.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }
    if (password.length < 8 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    // Hash the incoming raw token and compare
    const hashToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken:   hashToken,
      resetPasswordExpires: { $gt: Date.now() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset link is invalid or has expired.' });
    }

    user.password             = password;
    user.resetPasswordToken   = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Optionally sign the user in immediately
    const jwtToken = signToken(user._id);

    res.json({
      success: true,
      message: 'Password updated successfully.',
      token: jwtToken,
      user: {
        id:    user._id,
        name:  user.name,
        email: user.email,
        role:  user.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { signup, login, getMe, forgotPassword, resetPassword };
