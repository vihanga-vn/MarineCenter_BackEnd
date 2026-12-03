const Category = require('../models/Category');
const Product = require('../models/Product');
const { deleteCloudinaryImage } = require('../config/cloudinary');

/**
 * Safely delete a Cloudinary image only if no other Category or Product still references it.
 * Wraps deletion in try/catch so Cloudinary failures never crash already-persisted DB writes.
 * @param {string|null|undefined} publicId
 * @param {'Category'|'Product'} [excludeModel]
 * @param {import('mongoose').Types.ObjectId|string} [excludeId]
 */
const cleanupUnusedCloudinaryImage = async (publicId, excludeModel, excludeId) => {
  if (!publicId || typeof publicId !== 'string' || !publicId.trim()) return;

  try {
    const categoryQuery = { 'image.publicId': publicId };
    const productQuery = { 'image.publicId': publicId };

    if (excludeModel === 'Category' && excludeId) {
      categoryQuery._id = { $ne: excludeId };
    }
    if (excludeModel === 'Product' && excludeId) {
      productQuery._id = { $ne: excludeId };
    }

    const [catRefs, prodRefs] = await Promise.all([
      Category.countDocuments(categoryQuery),
      Product.countDocuments(productQuery),
    ]);

    if (catRefs === 0 && prodRefs === 0) {
      await deleteCloudinaryImage(publicId);
    }
  } catch (err) {
    // Non-blocking cleanup warning (no credentials logged)
    console.warn(`Cloudinary image cleanup skipped for "${publicId}": ${err.message}`);
  }
};

module.exports = {
  cleanupUnusedCloudinaryImage,
};

