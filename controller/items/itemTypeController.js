const ItemType = require('../../models/items/ItemType');

// @desc    Add a new item type (unit)
// @route   POST /api/item-types/add
// @access  Protected
exports.addItemType = async (req, res) => {
    try {
        const { name } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: 'Item type name is required' });
        }

        // Check if this item type already exists for this company
        const existingType = await ItemType.findOne({ company: req.user.id, name: name.trim() });
        if (existingType) {
            return res.status(400).json({ success: false, message: 'This item type already exists' });
        }

        const itemType = await ItemType.create({
            company: req.user.id,
            name: name.trim()
        });

        res.status(201).json({
            success: true,
            message: 'Item type added successfully',
            data: itemType
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get all item types for the logged-in company
// @route   GET /api/item-types/get-all
// @access  Protected
exports.getItemTypes = async (req, res) => {
    try {
        const itemTypes = await ItemType.find({ company: req.user.id }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: itemTypes.length,
            data: itemTypes
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update an item type
// @route   PUT /api/item-types/:id
// @access  Protected
exports.updateItemType = async (req, res) => {
    try {
        const { name } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: 'Item type name is required' });
        }

        // Update with name, and ensure it belongs to the logged-in company
        const itemType = await ItemType.findOneAndUpdate(
            { _id: req.params.id, company: req.user.id },
            { name: name.trim() },
            { new: true, runValidators: true }
        );

        if (!itemType) {
            return res.status(404).json({ success: false, message: 'Item type not found or unauthorized' });
        }

        res.status(200).json({
            success: true,
            message: 'Item type updated successfully',
            data: itemType
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete an item type
// @route   DELETE /api/item-types/:id
// @access  Protected
exports.deleteItemType = async (req, res) => {
    try {
        const itemType = await ItemType.findOneAndDelete({ _id: req.params.id, company: req.user.id });

        if (!itemType) {
            return res.status(404).json({ success: false, message: 'Item type not found' });
        }

        res.status(200).json({ success: true, message: 'Item type deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};