const express = require('express');
const router = express.Router();
const { protect } = require('../../middlewares/authMiddleware');
const {
    createBill,
    downloadBillPDF,
    getCompanyBills,
    getBillById,
    updateBill,
    deleteBill
} = require('../../controller/bill/billController');

router.post('/create', protect, createBill);
router.get('/get-all', protect, getCompanyBills);
router.get('/:id/pdf', protect, downloadBillPDF); 
router.get('/:id', protect, getBillById);         
router.put('/:id', protect, updateBill);          
router.delete('/:id', protect, deleteBill);

module.exports = router;