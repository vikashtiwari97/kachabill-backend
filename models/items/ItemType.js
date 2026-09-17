const mongoose = require('mongoose');

const itemTypeSchema = new mongoose.Schema({
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true
    },
    name: {
        type: String,
        required: [true, 'Please add an item type name'],
        trim: true
    }
}, { timestamps: true });

// Ek company ek hi naam ka type 2 baar nahi bana sakti (e.g., 'Kg' do baar nahi aayega)
itemTypeSchema.index({ company: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('ItemType', itemTypeSchema);