const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const Category = require('../models/Category');
const Product = require('../models/Product');

describe('Product API Integration Tests', () => {
  let testCategoryId;
  let secondCategoryId;
  let createdProductId;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
    }

    // Clean up test collections
    await Category.deleteMany({ slug: { $regex: /^test-prod-/ } });
    await Product.deleteMany({ partNumber: { $regex: /^TEST-PROD-/ } });

    // Seed test categories
    const cat1 = await Category.create({
      name: 'Test Prod Outboard Parts',
      slug: 'test-prod-outboard-parts',
    });
    testCategoryId = cat1._id.toString();

    const cat2 = await Category.create({
      name: 'Test Prod Electricals',
      slug: 'test-prod-electricals',
    });
    secondCategoryId = cat2._id.toString();
  }, 30000);

  afterAll(async () => {
    // Clean up created documents
    await Category.deleteMany({ slug: { $regex: /^test-prod-/ } });
    await Product.deleteMany({ partNumber: { $regex: /^TEST-PROD-/ } });
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }, 30000);

  describe('POST /api/products', () => {
    it('should create a valid product with whole-number LKR price and stock', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Test Yamaha Impeller Kit',
        partNumber: 'test-prod-yam-001',
        brand: 'yamaha',
        category: testCategoryId,
        description: 'OEM water pump impeller kit for testing',
        price: 28500,
        stockQuantity: 10,
        lowStockThreshold: 4,
        isActive: true,
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('_id');
      expect(res.body.data.name).toBe('Test Yamaha Impeller Kit');
      expect(res.body.data.partNumber).toBe('TEST-PROD-YAM-001'); // normalized uppercase
      expect(res.body.data.brand).toBe('Yamaha'); // normalized Title Case
      expect(res.body.data.price).toBe(28500);
      expect(res.body.data.stockQuantity).toBe(10);
      expect(res.body.data.inStock).toBe(true);
      expect(res.body.data.isLowStock).toBe(false);
      expect(res.body.data.category.name).toBe('Test Prod Outboard Parts');

      createdProductId = res.body.data._id;
    });

    it('should reject decimal LKR price', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Decimal Price Product',
        partNumber: 'TEST-PROD-DEC-01',
        brand: 'Suzuki',
        category: testCategoryId,
        price: 28500.5,
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/non-negative whole integer in LKR/i);
    });

    it('should reject negative price', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Negative Price Product',
        partNumber: 'TEST-PROD-NEG-01',
        brand: 'Suzuki',
        category: testCategoryId,
        price: -100,
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Price must be a non-negative whole integer/i);
    });

    it('should reject negative stock quantity', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Negative Stock Product',
        partNumber: 'TEST-PROD-STK-01',
        brand: 'Mercury',
        category: testCategoryId,
        price: 5000,
        stockQuantity: -5,
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Stock quantity must be a non-negative integer/i);
    });

    it('should reject decimal stock quantity', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Decimal Stock Product',
        partNumber: 'TEST-PROD-STK-02',
        brand: 'Mercury',
        category: testCategoryId,
        price: 5000,
        stockQuantity: 3.5,
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Stock quantity must be a non-negative integer/i);
    });

    it('should reject non-existent category reference', async () => {
      const fakeCategoryId = new mongoose.Types.ObjectId();
      const res = await request(app).post('/api/products').send({
        name: 'Fake Category Product',
        partNumber: 'TEST-PROD-CAT-01',
        brand: 'Tohatsu',
        category: fakeCategoryId,
        price: 7500,
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/referenced category does not exist/i);
    });

    it('should reject duplicate part number for the SAME brand with 409 Conflict', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Duplicate Part Product',
        partNumber: 'test-prod-yam-001', // duplicate under Yamaha
        brand: 'YAMAHA', // variant casing resolves to Yamaha
        category: testCategoryId,
        price: 32000,
      });

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe(
        'Another product with this part number already exists under this brand.'
      );
    });

    it('should allow the SAME part number for a DIFFERENT brand', async () => {
      const res = await request(app).post('/api/products').send({
        name: 'Mercury Equivalent Part',
        partNumber: 'TEST-PROD-YAM-001', // same part number
        brand: 'Mercury', // different brand
        category: testCategoryId,
        price: 31000,
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.brand).toBe('Mercury');
    });
  });

  describe('GET /api/products', () => {
    it('should retrieve products list populated with category', async () => {
      const res = await request(app).get('/api/products');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.count).toBeGreaterThanOrEqual(1);

      const prod = res.body.data.find((p) => p._id.toString() === createdProductId);
      expect(prod).toBeDefined();
      expect(prod.category).toHaveProperty('name');
      expect(prod).toHaveProperty('inStock');
      expect(prod).toHaveProperty('isLowStock');
    });

    it('should filter products by category', async () => {
      const res = await request(app).get(`/api/products?category=${testCategoryId}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.forEach((prod) => {
        expect(prod.category._id.toString()).toBe(testCategoryId);
      });
    });

    it('should search products by keyword', async () => {
      const res = await request(app).get('/api/products?search=Impeller');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].name).toMatch(/Impeller/i);
    });
  });

  describe('GET /api/products/:id', () => {
    it('should retrieve a single product by ID', async () => {
      const res = await request(app).get(`/api/products/${createdProductId}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(createdProductId);
      expect(res.body.data.category._id).toBe(testCategoryId);
    });

    it('should return 404 for a non-existent product ID', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const res = await request(app).get(`/api/products/${nonExistentId}`);

      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not found/i);
    });
  });

  describe('PUT /api/products/:id', () => {
    it('should update product fields and normalize values', async () => {
      const res = await request(app).put(`/api/products/${createdProductId}`).send({
        price: 29500,
        stockQuantity: 3,
        lowStockThreshold: 4,
        brand: '  yamaha marine  ',
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.price).toBe(29500);
      expect(res.body.data.stockQuantity).toBe(3);
      expect(res.body.data.brand).toBe('Yamaha Marine'); // normalized Title Case
      expect(res.body.data.inStock).toBe(true);
      expect(res.body.data.isLowStock).toBe(true); // 3 <= 4
    });

    it('should allow changing category to another existing category', async () => {
      const res = await request(app).put(`/api/products/${createdProductId}`).send({
        category: secondCategoryId,
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.category._id.toString()).toBe(secondCategoryId);
    });
  });

  describe('DELETE /api/products/:id', () => {
    it('should delete product successfully', async () => {
      const res = await request(app).delete(`/api/products/${createdProductId}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toMatch(/deleted successfully/i);

      // Verify deletion in database
      const found = await Product.findById(createdProductId);
      expect(found).toBeNull();
    });
  });

  describe('Security: Production Mode Restriction', () => {
    const originalEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    it('should return 403 Forbidden when NODE_ENV === "production"', async () => {
      process.env.NODE_ENV = 'production';

      const res = await request(app).get('/api/products');

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Access denied/i);
    });
  });
});
