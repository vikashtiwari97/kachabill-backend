const express = require('express');
const router = express.Router();
const { protect } = require('../../middlewares/authMiddleware'); // Apna sahi path check kar lena
const {
    addCustomer,
    getCompanyCustomers,
    getCustomerById,
    updateCustomer,
    deleteCustomer
} = require('../../controller/customer/customerController'); // Apna controller path check kar lena

// Saare routes protected hain (Token compulsory hai)
router.post('/add', protect, addCustomer);
router.get('/get-all', protect, getCompanyCustomers);
router.route('/:id')
    .get(protect, getCustomerById)
    .put(protect, updateCustomer)
    .delete(protect, deleteCustomer);

module.exports = router;