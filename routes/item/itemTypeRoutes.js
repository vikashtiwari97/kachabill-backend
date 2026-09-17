const express = require('express');
const router = express.Router();

const { protect } = require('../../middlewares/authMiddleware');
const {
    addItemType,
    getItemTypes,
    updateItemType,
    deleteItemType
} = require('../../controller/items/itemTypeController');

// All routes are protected
router.post('/add', protect, addItemType);
router.get('/get-all', protect, getItemTypes);
router.route('/:id')
    .put(protect, updateItemType)
    .delete(protect, deleteItemType);

module.exports = router;