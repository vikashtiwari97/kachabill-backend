const express = require('express');
const upload = require('../middlewares/upload');
const { uploadImage, getImage } = require('../controller/fileController');
const { protect } = require('../middlewares/authMiddleware'); // Agar sirf logged in user ko upload allow karna hai

const router = express.Router();

// Upload image route (middleware as single upload)
// 'image' frontend me form-data ka key name hona chahiye
router.post('/upload', protect, upload.single('image'), uploadImage);

// Get image route (frontend se image load karne ke liye)
// Ispe protect mat lagana warna frontend image render nahi kar payega
router.get('/image/:filename', getImage);

module.exports = router;