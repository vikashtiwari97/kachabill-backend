const express = require('express');
const router = express.Router();

// Middlewares aur Controller import karo
const { protect } = require('../../middlewares/authMiddleware'); 
const { initiatePayment, verifyPayment , paymentWebhook } = require('../../controller/payU/paymentController');

// 1. Payment Generate karne ke liye (App hit karegi sabse pehle)
router.post('/create', protect, initiatePayment);

// 2. Payment Verify karne ke liye (App SDK se success aane ke baad hit karegi)
router.post('/verify', protect, verifyPayment)

// ==========================================
// 3. WEBHOOK ROUTE (PayU ka server direct isko hit karega)
// ==========================================
// 🚨 IMPORTANT: Isme 'protect' middleware NAHI lagana hai kyunki PayU ke paas user ka JWT token nahi hoga.
router.post('/webhook', paymentWebhook);

module.exports = router;