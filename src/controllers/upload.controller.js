const { uploadImageBuffer } = require('../config/cloudinary');

const FOLDER_MAP = {
  categories: 'marine-service-center/categories',
  products: 'marine-service-center/products',
};

/**
 * @desc    Upload an image to Cloudinary
 * @route   POST /api/uploads/image
 * @access  Restricted to Dev Mode
 */
const uploadImage = async (req, res) => {
  try {
    const folderType = (req.body?.folderType || req.query?.folderType || 'products')
      .toString()
      .toLowerCase();

    const targetFolder = FOLDER_MAP[folderType];
    if (!targetFolder) {
      return res.status(400).json({
        success: false,
        message: 'Invalid folderType. Allowed values are "categories" or "products".',
      });
    }

    const uploaded = await uploadImageBuffer(req.file.buffer, targetFolder);

    return res.status(201).json({
      success: true,
      data: uploaded,
    });
  } catch (error) {
    return res.status(502).json({
      success: false,
      message: error.message || 'Image upload service failed.',
    });
  }
};

module.exports = {
  uploadImage,
  FOLDER_MAP,
};

