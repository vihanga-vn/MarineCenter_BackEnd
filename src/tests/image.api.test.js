const request = require('supertest');
const mongoose = require('mongoose');

jest.mock('../config/cloudinary', () => ({
  uploadImageBuffer: jest.fn(),
  deleteCloudinaryImage: jest.fn(),
  ensureCloudinaryConfigured: jest.fn(),
}));

const { uploadImageBuffer, deleteCloudinaryImage } = require('../config/cloudinary');
const app = require('../app');
const Category = require('../models/Category');
const Product = require('../models/Product');

// Valid minimal 1x1 PNG magic-bytes buffer
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

// Valid minimal JPEG magic-bytes buffer
const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

describe('Image Upload & Management API Integration Tests', () => {
  let categoryId;
  let productId;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
    }
    await Category.deleteMany({ slug: { $regex: /^imgtest-/ } });
    await Product.deleteMany({ partNumber: { $regex: /^IMGTEST-/ } });
  }, 30000);

  afterAll(async () => {
    await Product.deleteMany({ partNumber: { $regex: /^IMGTEST-/ } });
    await Category.deleteMany({ slug: { $regex: /^imgtest-/ } });
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }, 30000);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/uploads/image', () => {
    it('uploads a valid PNG image to the categories folder', async () => {
      uploadImageBuffer.mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/demo/image/upload/v1/marine-service-center/categories/cat1.png',
        publicId: 'marine-service-center/categories/cat1',
      });

      const res = await request(app)
        .post('/api/uploads/image')
        .field('folderType', 'categories')
        .attach('image', VALID_PNG_BUFFER, { filename: 'cat.png', contentType: 'image/png' });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.url).toContain('res.cloudinary.com');
      expect(res.body.data.publicId).toBe('marine-service-center/categories/cat1');
      expect(uploadImageBuffer).toHaveBeenCalledWith(
        expect.any(Buffer),
        'marine-service-center/categories'
      );
    });

    it('uploads a valid JPEG image to the products folder', async () => {
      uploadImageBuffer.mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/demo/image/upload/v1/marine-service-center/products/prod1.jpg',
        publicId: 'marine-service-center/products/prod1',
      });

      const res = await request(app)
        .post('/api/uploads/image')
        .field('folderType', 'products')
        .attach('image', VALID_JPEG_BUFFER, { filename: 'part.jpg', contentType: 'image/jpeg' });

      expect(res.statusCode).toBe(201);
      expect(uploadImageBuffer).toHaveBeenCalledWith(
        expect.any(Buffer),
        'marine-service-center/products'
      );
    });

    it('rejects unsupported file types', async () => {
      const res = await request(app)
        .post('/api/uploads/image')
        .field('folderType', 'categories')
        .attach('image', Buffer.from('plain text data'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Unsupported file type/i);
      expect(uploadImageBuffer).not.toHaveBeenCalled();
    });

    it('rejects spoofed image MIME type with invalid magic bytes', async () => {
      const res = await request(app)
        .post('/api/uploads/image')
        .field('folderType', 'products')
        .attach('image', Buffer.from('not-actually-a-png-file'), {
          filename: 'fake.png',
          contentType: 'image/png',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Invalid image file content/i);
      expect(uploadImageBuffer).not.toHaveBeenCalled();
    });

    it('rejects files exceeding the 5MB size limit', async () => {
      const oversizedBuffer = Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 10)]);

      const res = await request(app)
        .post('/api/uploads/image')
        .field('folderType', 'products')
        .attach('image', oversizedBuffer, { filename: 'huge.png', contentType: 'image/png' });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/5MB limit/i);
      expect(uploadImageBuffer).not.toHaveBeenCalled();
    });

    it('handles Cloudinary upload failure gracefully', async () => {
      uploadImageBuffer.mockRejectedValueOnce(new Error('Cloudinary service unavailable'));

      const res = await request(app)
        .post('/api/uploads/image')
        .field('folderType', 'products')
        .attach('image', VALID_PNG_BUFFER, { filename: 'part.png', contentType: 'image/png' });

      expect(res.statusCode).toBe(502);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Cloudinary service unavailable/i);
    });
  });

  describe('Category & Product Image Lifecycle (Create, Replace, Remove, Delete)', () => {
    it('creates a category with a Cloudinary image', async () => {
      const res = await request(app)
        .post('/api/categories')
        .send({
          name: 'ImgTest Cooling',
          slug: 'imgtest-cooling',
          image: {
            url: 'https://res.cloudinary.com/demo/image/upload/v1/marine-service-center/categories/old_cat.png',
            publicId: 'marine-service-center/categories/old_cat',
          },
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.data.image.publicId).toBe('marine-service-center/categories/old_cat');
      categoryId = res.body.data._id;
    });

    it('creates a product with an external image URL without inventing a publicId', async () => {
      const res = await request(app)
        .post('/api/products')
        .send({
          name: 'ImgTest Water Pump',
          partNumber: 'IMGTEST-WP-01',
          brand: 'Yamaha',
          category: categoryId,
          price: 12500,
          stockQuantity: 4,
          image: {
            url: 'https://cdn.example.com/images/water-pump.jpg',
            publicId: 'should-be-ignored',
          },
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.data.image.url).toBe('https://cdn.example.com/images/water-pump.jpg');
      expect(res.body.data.image.publicId).toBeNull();
      productId = res.body.data._id;
    });

    it('rejects unsafe localhost/private network image URLs', async () => {
      const res = await request(app)
        .post('/api/categories')
        .send({
          name: 'ImgTest Unsafe',
          slug: 'imgtest-unsafe',
          image: { url: 'http://127.0.0.1:8080/internal.png' },
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.message).toMatch(/not permitted/i);
    });

    it('replaces a category Cloudinary image and deletes the old one after DB save succeeds', async () => {
      deleteCloudinaryImage.mockResolvedValueOnce({ result: 'ok' });

      const res = await request(app)
        .put(`/api/categories/${categoryId}`)
        .send({
          image: {
            url: 'https://res.cloudinary.com/demo/image/upload/v2/marine-service-center/categories/new_cat.png',
            publicId: 'marine-service-center/categories/new_cat',
          },
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.image.publicId).toBe('marine-service-center/categories/new_cat');
      expect(deleteCloudinaryImage).toHaveBeenCalledTimes(1);
      expect(deleteCloudinaryImage).toHaveBeenCalledWith(
        'marine-service-center/categories/old_cat'
      );
    });

    it('does NOT delete old Cloudinary image if DB update fails', async () => {
      const res = await request(app)
        .put(`/api/categories/${categoryId}`)
        .send({
          name: 'A', // Invalid: min length is 2
          image: {
            url: 'https://res.cloudinary.com/demo/image/upload/v3/marine-service-center/categories/fail.png',
            publicId: 'marine-service-center/categories/fail',
          },
        });

      expect(res.statusCode).toBe(400);
      expect(deleteCloudinaryImage).not.toHaveBeenCalled();
    });

    it('replaces product external URL with Cloudinary image and does NOT call delete for external URL', async () => {
      const res = await request(app)
        .put(`/api/products/${productId}`)
        .send({
          image: {
            url: 'https://res.cloudinary.com/demo/image/upload/v1/marine-service-center/products/prod_img.png',
            publicId: 'marine-service-center/products/prod_img',
          },
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.image.publicId).toBe('marine-service-center/products/prod_img');
      expect(deleteCloudinaryImage).not.toHaveBeenCalled();
    });

    it('removes product image and cleans up Cloudinary image', async () => {
      deleteCloudinaryImage.mockResolvedValueOnce({ result: 'ok' });

      const res = await request(app)
        .put(`/api/products/${productId}`)
        .send({
          image: { url: null, publicId: null },
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.image.url).toBeNull();
      expect(res.body.data.image.publicId).toBeNull();
      expect(deleteCloudinaryImage).toHaveBeenCalledWith('marine-service-center/products/prod_img');
    });

    it('deletes product with external URL without calling Cloudinary destroy, then deletes category and cleans up its Cloudinary image', async () => {
      // Set external URL on product first
      await request(app)
        .put(`/api/products/${productId}`)
        .send({ image: { url: 'https://cdn.example.com/ext.jpg' } });

      const delProdRes = await request(app).delete(`/api/products/${productId}`);
      expect(delProdRes.statusCode).toBe(200);
      expect(deleteCloudinaryImage).not.toHaveBeenCalled();

      deleteCloudinaryImage.mockResolvedValueOnce({ result: 'ok' });
      const delCatRes = await request(app).delete(`/api/categories/${categoryId}`);
      expect(delCatRes.statusCode).toBe(200);
      expect(deleteCloudinaryImage).toHaveBeenCalledWith(
        'marine-service-center/categories/new_cat'
      );
    });
  });
});

