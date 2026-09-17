const express = require('express');
const router = express.Router();

const { protect } = require('../../middlewares/authMiddleware'); 
const {
    addItem,
    getCompanyItems,
    getItemById,
    updateItem,
    deleteItem
} = require('../../controller/items/itemController');

// Saare routes protected (Logged in company ke liye hi chalenge)
router.post('/add', protect, addItem);
router.get('/get-all', protect, getCompanyItems);

router.route('/:id')
    .get(protect, getItemById)
    .put(protect, updateItem)
    .delete(protect, deleteItem);

module.exports = router;