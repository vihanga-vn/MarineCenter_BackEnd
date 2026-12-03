const Category = require('../models/Category');
const { normalizeImagePayload } = require('../utils/imageValidation');
const { cleanupUnusedCloudinaryImage } = require('../utils/imageCleanup');

/**
 * @desc    Create a new category
 * @route   POST /api/categories
 * @access  Restricted to Dev Mode
 */
const createCategory = async (req, res, next) => {
  try {
    const { name, slug, description, image, isActive } = req.body;

    const imageCheck = normalizeImagePayload(image);
    if (!imageCheck.valid) {
      return res.status(400).json({
        success: false,
        message: imageCheck.message,
      });
    }

    const category = new Category({
      name,
      slug,
      description,
      image: imageCheck.image,
      isActive: isActive !== undefined ? isActive : true,
    });

    const savedCategory = await category.save();

    res.status(201).json({
      success: true,
      data: savedCategory,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Retrieve all categories
 * @route   GET /api/categories
 * @access  Restricted to Dev Mode
 */
const getAllCategories = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const categories = await Category.find(filter).sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Retrieve an individual category by ID
 * @route   GET /api/categories/:id
 * @access  Restricted to Dev Mode
 */
const getCategoryById = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a category
 * @route   PUT /api/categories/:id
 * @access  Restricted to Dev Mode
 */
const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    const { name, slug, description, image, isActive } = req.body;
    const previousPublicId = category.image?.publicId || null;

    if (image !== undefined) {
      const imageCheck = normalizeImagePayload(image);
      if (!imageCheck.valid) {
        return res.status(400).json({
          success: false,
          message: imageCheck.message,
        });
      }
      category.image = imageCheck.image;
    }

    if (name !== undefined) category.name = name;
    if (slug !== undefined) category.slug = slug;
    if (description !== undefined) category.description = description;
    if (isActive !== undefined) category.isActive = isActive;

    const updatedCategory = await category.save();

    // Only clean up previous Cloudinary image after DB save succeeds
    const currentPublicId = updatedCategory.image?.publicId || null;
    if (previousPublicId && previousPublicId !== currentPublicId) {
      await cleanupUnusedCloudinaryImage(previousPublicId, 'Category', updatedCategory._id);
    }

    res.status(200).json({
      success: true,
      data: updatedCategory,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a category (restricted if products reference it)
 * @route   DELETE /api/categories/:id
 * @access  Restricted to Dev Mode
 */
const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    // Check referential integrity: reject if products reference this category
    const canDelete = await Category.canDelete(category._id);
    if (!canDelete) {
      return res.status(409).json({
        success: false,
        message:
          'Cannot delete category: associated products still reference this category. Deactivate using isActive instead.',
      });
    }

    const publicIdToDelete = category.image?.publicId || null;
    await category.deleteOne();

    if (publicIdToDelete) {
      await cleanupUnusedCloudinaryImage(publicIdToDelete, 'Category', category._id);
    }

    res.status(200).json({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
};
