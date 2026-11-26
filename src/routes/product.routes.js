const express = require('express');
const router = express.Router();
const devModeOnly = require('../middleware/devModeOnly');
const {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} = require('../controllers/product.controller');

// Restrict all product endpoints to dev mode until auth is implemented
router.use(devModeOnly);

router.route('/').post(createProduct).get(getAllProducts);
router.route('/:id').get(getProductById).put(updateProduct).delete(deleteProduct);

module.exports = router;
