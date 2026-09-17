const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        // Connection pooling for 1 lakh users (maxPoolSize)
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            maxPoolSize: 100, // Handle multiple concurrent requests
            serverSelectionTimeoutMS: 5000,
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        
        // GridFS bucket setup for files/images
        let gfs = new mongoose.mongo.GridFSBucket(conn.connection.db, {
            bucketName: 'uploads'
        });
        
        return { conn, gfs };
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
};

module.exports = connectDB;