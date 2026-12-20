const crypto = require('crypto');
const Order = require('../models/Order');
const { confirmOrderPayment, statusDefaultMessage } = require('./order.controller');

/**
 * POST /api/webhooks/razorpay
 *
 * Razorpay sends a raw POST with an X-Razorpay-Signature header. The HMAC must
 * be computed over the raw body, which is why this route is mounted BEFORE
 * express.json() and parsed with express.raw().
 *
 * Reference: https://razorpay.com/docs/webhooks/validate-test/
 */
const handleRazorpayWebhook = async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!signature || !secret) {
    return res.status(400).json({ success: false, message: 'Missing signature or webhook secret.' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(req.body) // Buffer — raw body
    .digest('hex');
  if (expectedSignature !== signature) {
    console.warn('[Webhook] Invalid signature — possible spoofed request.');
    return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
  }

  let event;
  try {
    event = JSON.parse(req.body.toString());
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid JSON payload.' });
  }
  console.log(`[Webhook] Event received: ${event.event}`);

  try {
    switch (event.event) {
      // payment.captured and order.paid both mean money moved successfully
      case 'payment.captured':
      case 'order.paid': {
        const entity = event.event === 'order.paid'
          ? event.payload.order.entity
          : event.payload.payment.entity;
        // order.paid carries the order id directly; payment.captured carries payment.order_id
        const razorpayOrderId = entity.id || entity.order_id;
        const paymentId = event.payload.payment?.entity?.id || '';
        const order = await confirmOrderPayment(razorpayOrderId, paymentId);
        if (order) {
          order.webhookVerified = true;
          await order.save({ validateBeforeSave: false });
          console.log(`[Webhook] Order ${order.orderNumber} confirmed as paid.`);
        } else {
          console.warn(`[Webhook] No matching order for Razorpay order ${razorpayOrderId}.`);
        }
        break;
      }
      case 'payment.failed': {
        const payment = event.payload.payment.entity;
        const order = await Order.findOne({ razorpayOrderId: payment.order_id });
        if (order) {
          order.paymentStatus = 'failed';
          order.webhookVerified = true;
          order.trackingTimeline.push({
            status:    'pending',
            message:   'Online payment failed. You can retry checkout.',
            timestamp: new Date(),
          });
          await order.save();
          console.log(`[Webhook] Payment failed for order ${payment.order_id}.`);
        }
        break;
      }
      case 'refund.processed':
      case 'refund.created': {
        const refund = event.payload.refund.entity;
        const order = await Order.findOne({ razorpayPaymentId: refund.payment_id });
        if (order) {
          order.paymentStatus = 'refunded';
          order.status        = 'refunded';
          order.refundAmount  = (refund.amount || 0) / 100;
          order.refundedAt    = new Date();
          order.webhookVerified = true;
          order.trackingTimeline.push({
            status:    'refunded',
            message:   statusDefaultMessage('refunded'),
            timestamp: new Date(),
          });
          await order.save();
          console.log(`[Webhook] Refund recorded for payment ${refund.payment_id}.`);
        }
        break;
      }
      default:
        console.log(`[Webhook] Unhandled event type: ${event.event}.`);
    }
  } catch (err) {
    console.error('[Webhook] Handler error:', err);
    // Acknowledge with 200 so Razorpay does not retry; the error is logged above.
  }
  res.status(200).json({ received: true });
};

module.exports = { handleRazorpayWebhook };
