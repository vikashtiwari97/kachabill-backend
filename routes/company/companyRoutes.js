const express = require('express');
const router = express.Router();

// 1. Apne saare controllers import karo
const {
    registerCompany,
    loginCompany,
    getCompanyProfile,
    updateCompanyProfile,
    deleteCompany
} = require('../../controller/comapny/companyController');

// 2. Middlewares import karo
const { protect } = require('../../middlewares/authMiddleware'); // Jo apne pehle diya tha
const upload = require('../../middlewares/upload'); // GridFS multer middleware

// --- PUBLIC ROUTES (No Token Required) ---

// Register (Form-data me 'logo' naam ki field honi chahiye image ke liye)
router.post('/register', upload.single('logo'), registerCompany);

// Login 
router.post('/login', loginCompany);


// --- PROTECTED ROUTES (Token Required) ---

// .route('/profile') use karne se hum ek hi endpoint pe alag alag method laga sakte hain
router.route('/profile')
    .get(protect, getCompanyProfile) // Profile data lana
    .put(protect, upload.single('logo'), updateCompanyProfile) // Profile update karna (with logo support)
    .delete(protect, deleteCompany); // Account delete karna

module.exports = router;