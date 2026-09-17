const mongoose = require('mongoose');

// GridFS bucket setup
let gfsBucket;
mongoose.connection.once('open', () => {
    gfsBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
        bucketName: 'uploads'
    });
});

// @desc    Upload an image
exports.uploadImage = (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }
        res.status(200).json({
            success: true,
            message: 'File uploaded successfully',
            file: req.file // Isme filename hoga jo DB me save karna hoga
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Upload Error', error: error.message });
    }
};

// @desc    Get image by filename (For frontend to display `<img src="...">`)
exports.getImage = async (req, res) => {
    try {
        // DB me check karein ki file exist karti hai ya nahi
        const files = await gfsBucket.find({ filename: req.params.filename }).toArray();

        if (!files || files.length === 0) {
            return res.status(404).json({ success: false, message: 'No file exists' });
        }

        // Agar file hai, to usko direct response (res) me stream kar dein
        gfsBucket.openDownloadStreamByName(req.params.filename).pipe(res);
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching file', error: error.message });
    }
};