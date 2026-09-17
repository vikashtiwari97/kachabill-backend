const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true 
    },
    customerName: {
        type: String,
        required: [true, 'Please add customer name'], // Contact person name
        trim: true
    },
    // Nayi field add ki hai - Optional
    customerCompanyName: {
        type: String,
        trim: true,
        default: '' // Agar koi daalna chahe to theek, warna blank rahega
    },
    phone: {
        type: String,
        required: [true, 'Please add phone number'],
        match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit mobile number']
    },
    email: {
        type: String,
        default: '',
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})*$/, 'Please add a valid email']
    },
    gstin: {
        type: String,
        uppercase: true,
        trim: true,
        default: null 
    },
    panNumber: {
        type: String,
        uppercase: true,
        trim: true,
        default: null
    },
    customerType: {
        type: String,
        enum: ['B2B', 'B2C'], 
        default: 'B2C'
    },
    address: {
        line1: { type: String, required: [true, 'Address line 1 is required'] },
        line2: { type: String, default: '' },
        city: { type: String, required: [true, 'City is required'] },
        state: { type: String, required: [true, 'State is required'] },
        pincode: { 
            type: String, 
            required: [true, 'Pincode is required'],
            match: [/^[0-9]{6}$/, 'Please enter a valid 6-digit Pincode']
        },
        country: { type: String, default: 'India' }
    },
    openingBalance: {
        type: Number,
        default: 0 
    },
    balanceType: {
        type: String,
        enum: ['To Pay', 'To Receive', 'Advance', 'Zero'],
        default: 'Zero'
    }
}, { timestamps: true });

module.exports = mongoose.model('Customer', customerSchema);