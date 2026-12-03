const Product = require('../models/Product');
const Category = require('../models/Category');
const { normalizeImagePayload } = require('../utils/imageValidation');
const { cleanupUnusedCloudinaryImage } = require('../utils/imageCleanup');

/**
 * @desc    Create a new product
 * @route   POST /api/products
 * @access  Restricted to Dev Mode
 */
const createProduct = async (req, res, next) => {
  try {
    const {
      name,
      partNumber,
      brand,
      category,
      description,
      image,
      price,
      stockQuantity,
      lowStockThreshold,
      isActive,
    } = req.body;

    const imageCheck = normalizeImagePayload(image);
    if (!imageCheck.valid) {
      return res.status(400).json({
        success: false,
        message: imageCheck.message,
      });
    }

    // Verify referenced category exists
    if (category) {
      const categoryExists = await Category.findById(category);
      if (!categoryExists) {
        return res.status(400).json({
          success: false,
          message: 'Referenced category does not exist',
        });
      }
    }

    const product = new Product({
      name,
      partNumber,
      brand,
      category,
      description,
      image: imageCheck.image,
      price,
      stockQuantity: stockQuantity !== undefined ? stockQuantity : 0,
      lowStockThreshold: lowStockThreshold !== undefined ? lowStockThreshold : 5,
      isActive: isActive !== undefined ? isActive : true,
    });

    const savedProduct = await product.save();
    await savedProduct.populate('category', 'name slug isActive');

    res.status(201).json({
      success: true,
      data: savedProduct,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Retrieve all products (with optional filtering)
 * @route   GET /api/products
 * @access  Restricted to Dev Mode
 */
const getAllProducts = async (req, res, next) => {
  try {
    const filter = {};

    // Filter by category
    if (req.query.category) {
      filter.category = req.query.category;
    }

    // Filter by brand (case-insensitive regex)
    if (req.query.brand) {
      filter.brand = new RegExp(`^${req.query.brand.trim()}$`, 'i');
    }

    // Filter by active status
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    // Keyword search across partNumber, name, and brand
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: searchRegex }, { partNumber: searchRegex }, { brand: searchRegex }];
    }

    const products = await Product.find(filter)
      .populate('category', 'name slug isActive')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Retrieve an individual product by ID
 * @route   GET /api/products/:id
 * @access  Restricted to Dev Mode
 */
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate(
      'category',
      'name slug isActive'
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a product
 * @route   PUT /api/products/:id
 * @access  Restricted to Dev Mode
 */
const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const {
      name,
      partNumber,
      brand,
      category,
      description,
      image,
      price,
      stockQuantity,
      lowStockThreshold,
      isActive,
    } = req.body;

    const previousPublicId = product.image?.publicId || null;

    if (image !== undefined) {
      const imageCheck = normalizeImagePayload(image);
      if (!imageCheck.valid) {
        return res.status(400).json({
          success: false,
          message: imageCheck.message,
        });
      }
      product.image = imageCheck.image;
    }

    // Verify new category if category is being modified
    if (category !== undefined && category !== product.category?.toString()) {
      const categoryExists = await Category.findById(category);
      if (!categoryExists) {
        return res.status(400).json({
          success: false,
          message: 'Referenced category does not exist',
        });
      }
      product.category = category;
    }

    if (name !== undefined) product.name = name;
    if (partNumber !== undefined) product.partNumber = partNumber;
    if (brand !== undefined) product.brand = brand;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = price;
    if (stockQuantity !== undefined) product.stockQuantity = stockQuantity;
    if (lowStockThreshold !== undefined) product.lowStockThreshold = lowStockThreshold;
    if (isActive !== undefined) product.isActive = isActive;

    const updatedProduct = await product.save();
    await updatedProduct.populate('category', 'name slug isActive');

    // Only clean up previous Cloudinary image after DB save succeeds
    const currentPublicId = updatedProduct.image?.publicId || null;
    if (previousPublicId && previousPublicId !== currentPublicId) {
      await cleanupUnusedCloudinaryImage(previousPublicId, 'Product', updatedProduct._id);
    }

    res.status(200).json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a product
 * @route   DELETE /api/products/:id
 * @access  Restricted to Dev Mode
 */
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const publicIdToDelete = product.image?.publicId || null;
    await product.deleteOne();

    if (publicIdToDelete) {
      await cleanupUnusedCloudinaryImage(publicIdToDelete, 'Product', product._id);
    }

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
