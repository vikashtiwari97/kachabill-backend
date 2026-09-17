const Item = require('../../models/items/Item');

// @desc    Add a new item
// @route   POST /api/items/add
// @access  Protected
exports.addItem = async (req, res) => {
    try {
        const { itemName, itemType, hsnCode, gstRate, salesPrice, purchasePrice } = req.body;

        // Validation for required fields
        if (!itemName || !itemType) {
            return res.status(400).json({ success: false, message: 'Item name and type are required' });
        }

        const item = await Item.create({
            company: req.user.id, // Logged in company
            itemName,
            itemType,
            hsnCode: hsnCode || '',
            gstRate: gstRate || 0,
            salesPrice: salesPrice || 0,
            purchasePrice: purchasePrice || 0
        });

        res.status(201).json({
            success: true,
            message: 'Item added successfully',
            data: item
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get all items for logged-in company
// @route   GET /api/items/get-all
// @access  Protected
exports.getCompanyItems = async (req, res) => {
    try {
        const items = await Item.find({ company: req.user.id }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: items.length,
            data: items
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get a single item by ID
// @route   GET /api/items/:id
// @access  Protected
exports.getItemById = async (req, res) => {
    try {
        const item = await Item.findOne({ _id: req.params.id, company: req.user.id });

        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found' });
        }

        res.status(200).json({ success: true, data: item });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update an item
// @route   PUT /api/items/:id
// @access  Protected
exports.updateItem = async (req, res) => {
    try {
        // Prevent changing company ID
        let updateData = { ...req.body };
        delete updateData.company;

        const item = await Item.findOneAndUpdate(
            { _id: req.params.id, company: req.user.id },
            updateData,
            { new: true, runValidators: true }
        );

        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found or unauthorized' });
        }

        res.status(200).json({
            success: true,
            message: 'Item updated successfully',
            data: item
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete an item
// @route   DELETE /api/items/:id
// @access  Protected
exports.deleteItem = async (req, res) => {
    try {
        const item = await Item.findOneAndDelete({ _id: req.params.id, company: req.user.id });

        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found' });
        }

        res.status(200).json({ success: true, message: 'Item deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};