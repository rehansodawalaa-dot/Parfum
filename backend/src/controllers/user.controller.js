const User        = require('../models/User');
const Transaction = require('../models/Transaction');
const Order       = require('../models/Order');
const bcrypt      = require('bcryptjs');

/**
 * GET /api/users/dashboard
 * Returns the current user's profile + transaction summary.
 */
const getDashboard = async (req, res, next) => {
  try {
    const [transactions, totalSpent, orderCount] = await Promise.all([
      Transaction.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('razorpayOrderId amount currency plan status createdAt'),
      Transaction.aggregate([
        { $match: { user: req.user._id, status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Order.countDocuments({ user: req.user._id, paymentStatus: 'paid' }),
    ]);

    res.json({
      success: true,
      user: {
        id:               req.user._id,
        name:             req.user.name,
        firstName:        req.user.firstName,
        lastName:         req.user.lastName,
        email:            req.user.email,
        phone:            req.user.phone,
        phoneNumber:      req.user.phoneNumber,
        country:          req.user.country,
        plan:             req.user.plan,
        referralCode:     req.user.referralCode,
        referralCount:    req.user.referralCount,
        dataSaverEnabled: req.user.dataSaverEnabled,
        memberSince:      req.user.createdAt,
        lastLogin:        req.user.lastLogin,
      },
      stats: {
        totalSpentPaise:  totalSpent[0]?.total || 0,
        transactionCount: transactions.length,
        orderCount,
      },
      recentTransactions: transactions,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/users/profile
 * Update name/firstName/lastName/phone/country.
 */
const updateProfile = async (req, res, next) => {
  try {
    const allowed = ['name', 'firstName', 'lastName', 'phone', 'phoneNumber', 'country'];
    const update  = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) update[k] = req.body[k]; });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      update,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      user: {
        id:          user._id,
        name:        user.name,
        firstName:   user.firstName,
        lastName:    user.lastName,
        email:       user.email,
        phone:       user.phone,
        phoneNumber: user.phoneNumber,
        country:     user.country,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/users/settings
 * Update user preferences (dataSaverEnabled, etc.)
 */
const updateSettings = async (req, res, next) => {
  try {
    const { dataSaverEnabled } = req.body;
    const update = {};
    if (dataSaverEnabled !== undefined) update.dataSaverEnabled = Boolean(dataSaverEnabled);

    const user = await User.findByIdAndUpdate(
      req.user._id,
      update,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Settings updated.',
      settings: { dataSaverEnabled: user.dataSaverEnabled },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/users/change-password
 * Requires current password, then updates to new password.
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New passwords do not match.' });
    }
    if (newPassword.length < 8 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboard, updateProfile, updateSettings, changePassword };
