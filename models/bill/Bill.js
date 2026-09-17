const mongoose = require('mongoose');

const billSchema = new mongoose.Schema({
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true
    },
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Customer',
        required: true
    },
    invoiceNumber: {
        type: String,
        required: true
    },
    billDate: {
        type: Date,
        default: Date.now
    },
    dueDate: {
        type: Date
    },
    items: [
        {
            item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
            itemName: { type: String, required: true }, // Save name so if item is deleted later, bill remains intact
            quantity: { type: Number, required: true },
            rate: { type: Number, required: true }, // Sales Price at the time of billing
            gstRate: { type: Number, default: 0 }, // e.g., 0, 5, 12, 18
            taxableAmount: { type: Number, required: true }, // quantity * rate
            gstAmount: { type: Number, default: 0 },
            totalAmount: { type: Number, required: true } // taxableAmount + gstAmount
        }
    ],
    subTotal: { type: Number, required: true, default: 0 }, // Without GST
    totalGst: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true, default: 0 }, // Subtotal + GST
    amountPaid: { type: Number, default: 0 },
    balanceDue: { type: Number, default: 0 },
    paymentMode: {
        type: String,
        enum: ['Cash', 'UPI', 'Bank Transfer', 'Unpaid'],
        default: 'Unpaid'
    },
    status: {
        type: String,
        enum: ['Paid', 'Partial', 'Unpaid'],
        default: 'Unpaid'
    }
}, { timestamps: true });

module.exports = mongoose.model('Bill', billSchema);