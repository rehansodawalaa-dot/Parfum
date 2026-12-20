const User          = require('../models/User');
const Order         = require('../models/Order');
const Review        = require('../models/Review');
const SupportTicket = require('../models/SupportTicket');

/**
 * GET /api/admin/users
 */
const getUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find().sort({ createdAt: -1 }).skip(skip).limit(limit).select('-password'),
      User.countDocuments(),
    ]);
    res.json({ success: true, total, page, limit, users });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/admin/transactions
 * Payment history built from paid/attempted orders — the store's source of
 * truth for money movement (COD included once delivered/paid).
 */
const getTransactions = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;
    const filter = { paymentMethod: 'razorpay' };
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email')
        .select('orderNumber user razorpayOrderId razorpayPaymentId total paymentStatus status createdAt'),
      Order.countDocuments(filter),
    ]);
    const transactions = orders.map((o) => ({
      _id:             o._id,
      orderNumber:     o.orderNumber,
      user:            o.user,
      razorpayOrderId: o.razorpayOrderId,
      razorpayPaymentId: o.razorpayPaymentId,
      amount:          o.total * 100, // paise, matches legacy shape
      status:          o.paymentStatus,
      createdAt:        o.createdAt,
    }));
    res.json({ success: true, total, page, limit, transactions });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/admin/analytics
 * Store analytics: users, orders and revenue (rupees) from the orders collection.
 */
const getAnalytics = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      dataSaverUsers,
      totalOrders,
      paidOrders,
      codPendingOrders,
      totalRevenue,
      revenueByDay,
      statusBreakdown,
      countryBreakdown,
      openTickets,
      resolvedTickets,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ dataSaverEnabled: true }),
      Order.countDocuments(),
      Order.countDocuments({ paymentStatus: 'paid' }),
      Order.countDocuments({ paymentMethod: 'cod', paymentStatus: 'pending' }),
      Order.aggregate([
        { $match: { paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.aggregate([
        { $match: { paymentStatus: 'paid' } },
        {
          $group: {
            _id:     { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$total' },
            count:   { $sum: 1 },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 30 },
      ]),
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { country: { $ne: '' } } },
        { $group: { _id: '$country', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),
      SupportTicket.countDocuments({ status: 'open' }),
      SupportTicket.countDocuments({ status: 'resolved' }),
    ]);
    res.json({
      success: true,
      analytics: {
        totalUsers,
        activeUsers,
        dataSaverUsers,
        totalOrders,
        paidOrders,
        codPendingOrders,
        totalRevenueINR: totalRevenue[0]?.total || 0,
        statusBreakdown,
        revenueByDay,
        countryBreakdown,
        support: { openTickets, resolvedTickets },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/admin/users/:id/toggle-active
 */
const toggleUserActive = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });
    res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'}.`, isActive: user.isActive });
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers, getTransactions, getAnalytics, toggleUserActive };
