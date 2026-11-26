const express = require('express');
const router = express.Router();
const devModeOnly = require('../middleware/devModeOnly');
const {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} = require('../controllers/category.controller');

// Restrict all category endpoints to dev mode until auth is implemented
router.use(devModeOnly);

router.route('/').post(createCategory).get(getAllCategories);
router.route('/:id').get(getCategoryById).put(updateCategory).delete(deleteCategory);

module.exports = router;
