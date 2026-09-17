const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs'); // Import bcrypt
const User = require('../models/user/User'); 

dotenv.config();

const seedAdmin = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    try {
        const existingAdmin = await User.findOne({ email: 'admin@walkinhotels.com' });
        if (existingAdmin) {
            console.log('Admin already exists!');
            process.exit(1);
        }

        // Password ko encrypt (hash) karein
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('Admin@1234', salt);

        const adminData = {
            name: 'Super Admin',
            email: 'admin@walkinhotels.com',
            password: hashedPassword, // Hashed password save hoga
            role: 'admin'
        };

        await User.create(adminData);
        console.log('Admin seeded successfully! Email: admin@walkinhotels.com | Pass: Admin@1234');
        process.exit();
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
};

seedAdmin();