const cloudinary = require('cloudinary').v2;

/**
 * Ensure Cloudinary SDK is configured from environment variables.
 * Never logs or exposes credentials.
 */
const ensureCloudinaryConfigured = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary configuration is missing on the server.');
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
};

/**
 * Upload an image buffer to Cloudinary under the specified folder.
 * @param {Buffer} buffer
 * @param {string} folder
 * @returns {Promise<{ url: string, publicId: string }>}
 */
const uploadImageBuffer = (buffer, folder) => {
  ensureCloudinaryConfigured();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          return reject(new Error(error.message || 'Cloudinary upload failed'));
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    uploadStream.end(buffer);
  });
};

/**
 * Delete an image from Cloudinary by publicId.
 * @param {string} publicId
 * @returns {Promise<Object>}
 */
const deleteCloudinaryImage = async (publicId) => {
  if (!publicId || typeof publicId !== 'string') return null;
  ensureCloudinaryConfigured();
  return cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
};

module.exports = {
  cloudinary,
  ensureCloudinaryConfigured,
  uploadImageBuffer,
  deleteCloudinaryImage,
};

