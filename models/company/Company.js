const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const companySchema = new mongoose.Schema({
    companyName: {
        type: String,
        required: [true, 'Please add a company name'],
        trim: true
    },
    ownerName: {
        type: String,
        required: [true, 'Please add Owner or Contact Person name'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'Please add an email'],
        unique: true,
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please add a valid email']
    },
    password: {
        type: String,
        required: [true, 'Please add a password'],
        minlength: 6,
        select: false 
    },
    phone: {
        type: String,
        required: [true, 'Please add a primary phone number'],
        match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit mobile number']
    },
    alternatePhone: {
        type: String,
        default: null
    },
    gstNumber: {
        type: String,
        trim: true,
        index: true,
        default: null
    },
    panNumber: {
        type: String,
        trim: true,
        uppercase: true, // PAN humesha capital me hona chahiye
        default: null
    },
    businessType: {
        type: String, // e.g., Retail, Wholesale, Service, Manufacturing
        default: 'Retail'
    },
    // Address ko hum nested object me daalenge
    address: {
        line1: {
            type: String,
            required: [true, 'Address Line 1 is required'] // Shop No, Building name
        },
        line2: {
            type: String,
            default: '' // Landmark, Area (Optional)
        },
        city: {
            type: String,
            required: [true, 'City is required']
        },
        state: {
            type: String,
            required: [true, 'State is required']
        },
        pincode: {
            type: String,
            required: [true, 'Pincode is required'],
            match: [/^[0-9]{6}$/, 'Please enter a valid 6-digit Pincode']
        },
        country: {
            type: String,
            default: 'India'
        }
    },
    logo: {
        type: String, 
        default: 'default-logo.png'
    },
    isPayment: {
        type: Boolean,
        default: false 
    },
    subscriptionExpiry: {
        type: Date,
        default: null
    },
    lastTxnId: {
        type: String,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true // Future me agar kisi company ko block/suspend karna ho to
    }
}, { timestamps: true });

// Password hashing before saving
// Password hashing before saving (UPDATED)
companySchema.pre('save', async function () {
    // Agar password change nahi hua hai, toh bas yahin se wapas laut jao (return)
    if (!this.isModified('password')) {
        return; 
    }
    // Agar password change hua hai, tabhi hash karo
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Password match method
companySchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('Company', companySchema);