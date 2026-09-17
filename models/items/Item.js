const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true // Har company ke items fast load honge
    },
    itemName: {
        type: String,
        required: [true, 'Please add an item name'],
        trim: true
    },
    itemType: {
        type: String, // Jaise: 'Pcs', 'Dozen', 'Bulk', 'Roll', 'Kg', 'Ltr', 'Box'
        required: [true, 'Please specify the item type / unit'],
        trim: true
    },
    hsnCode: {
        type: String,
        trim: true,
        default: '' // Optional (GST billing me HSN/SAC code dalna padta hai)
    },
    gstRate: {
        type: Number, // Example: 0, 5, 12, 18, 28
        default: 0 // Optional (Agar GST nahi daala to 0% maan lenge)
    },
    // Future ke liye Price fields (Optional, user chahe to daal sakta hai, warna bill banate time daal dega)
    salesPrice: {
        type: Number,
        default: 0
    },
    purchasePrice: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

module.exports = mongoose.model('Item', itemSchema);