const express = require('express');
const router = express.Router();
const { protect } = require('../../middlewares/authMiddleware');
const {
    createBill,
    downloadBillPDF,
    getCompanyBills
} = require('../../controller/bill/billController');

router.post('/create', protect, createBill);
router.get('/get-all', protect, getCompanyBills);
router.get('/:id/pdf', protect, downloadBillPDF); // Mobile App yahan se seedha PDF link hit karke download kar sakti hai

module.exports = router;