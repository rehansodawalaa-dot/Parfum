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

    // Grant admin role to the configured admin email (bootstraps the first admin)
    if (
      process.env.ADMIN_EMAIL &&
      email.trim().toLowerCase() === String(process.env.ADMIN_EMAIL).trim().toLowerCase()
    ) {
      userData.role = 'admin';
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

    // Ensure the configured admin email always keeps admin access
    if (
      user.role !== 'admin' &&
      process.env.ADMIN_EMAIL &&
      user.email === String(process.env.ADMIN_EMAIL).trim().toLowerCase()
    ) {
      user.role = 'admin';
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

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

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

    const frontendBaseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]  // always use the first URL only
      .trim()
      .replace(/\/+$/, '');
    const resetUrl = `${frontendBaseUrl}/reset-password/${rawToken}`;

    // Log the reset link for development and fallback administration
    console.log(`[Auth] Password reset link for ${user.email}: ${resetUrl}`);

    await sendMail({
      to:      user.email,
      subject: 'Password Reset — J Raph Streach',
      html: `
        <div style="font-family:Inter,sans-serif;max-width:520px;margin:auto;padding:40px 24px;color:#0A0F0D;background:#F5F0E8;border:1px solid #e0d8c8;">
          <h2 style="font-family:Georgia,serif;font-weight:400;margin-bottom:8px;color:#0A0F0D;">Password Reset</h2>
          <p style="font-size:14px;color:#555;margin-bottom:24px;line-height:1.6;">
            We received a request to reset the password for your J Raph Streach account (<strong>${user.email}</strong>).
            Click the button below to set a new password — this link expires in <strong>1 hour</strong>.
          </p>
          <div style="margin:28px 0;">
            <a href="${resetUrl}"
               style="display:inline-block;background:#0A0F0D;color:#F5F0E8;text-decoration:none;
                      padding:14px 32px;font-size:13px;letter-spacing:0.15em;text-transform:uppercase;font-weight:600;">
              Reset Password
            </a>
          </div>
          <p style="font-size:12px;color:#777;margin-top:24px;line-height:1.5;">
            Or copy and paste this link into your browser:<br>
            <a href="${resetUrl}" style="color:#C8991E;word-break:break-all;">${resetUrl}</a>
          </p>
          <p style="font-size:12px;color:#999;margin-top:28px;">
            If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
          </p>
          <hr style="border:none;border-top:1px solid #e0d8c8;margin:32px 0;">
          <p style="font-size:11px;color:#999;letter-spacing:0.05em;text-transform:uppercase;">J Raph Streach · Haute Parfumerie Paris</p>
        </div>
      `,
      text: `Reset your J Raph Streach password: ${resetUrl} (Link expires in 1 hour)`,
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

    if (!token) {
      return res.status(400).json({ success: false, message: 'Reset token is required.' });
    }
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
    const hashToken = crypto.createHash('sha256').update(token.trim()).digest('hex');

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

    // Sign user in automatically with new token
    const jwtToken = signToken(user._id);

    res.json({
      success: true,
      message: 'Password updated successfully.',
      token: jwtToken,
      user: {
        id:           user._id,
        name:         user.name,
        email:        user.email,
        role:         user.role,
        referralCode: user.referralCode,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { signup, login, getMe, forgotPassword, resetPassword };
