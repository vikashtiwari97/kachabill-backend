const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true
    },
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Customer',
        required: true,
        index: true
    },
    txnType: {
        type: String,
        enum: ['DEBIT', 'CREDIT'], 
        required: true
        // DEBIT = Bill banaya (Paise aane baki hain)
        // CREDIT = Payment receive hui (Paise aa gaye)
    },
    amount: {
        type: Number,
        required: true
    },
    txnDate: {
        type: Date,
        default: Date.now
    },
    description: {
        type: String,
        required: true // e.g., "Invoice #INV-123456" or "Payment Received via UPI"
    },
    referenceId: {
        type: mongoose.Schema.Types.ObjectId,
        // Ye Bill ki ID ya Payment ki ID ho sakti hai future reference ke liye
        default: null
    }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);