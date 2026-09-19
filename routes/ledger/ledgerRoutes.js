const express = require('express');
const router = express.Router();
const { protect } = require('../../middlewares/authMiddleware');
const { getCustomerLedger , getAllLedgers } = require('../../controller/ledger/ledgerController');

// Logged-in company apna ledger check kar sakti hai
router.post('/customer', protect, getCustomerLedger);

router.get('/get-all', protect, getAllLedgers);

module.exports = router;