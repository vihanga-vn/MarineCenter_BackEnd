const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const Category = require('../models/Category');
const Product = require('../models/Product');

describe('Category API Integration Tests', () => {
  let testCategoryId;
  let referencedCategoryId;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
    }
    // Clean up any potential stale test documents
    await Category.deleteMany({ slug: { $regex: /^test-/ } });
    await Product.deleteMany({ partNumber: { $regex: /^TEST-/ } });
  }, 30000);

  afterAll(async () => {
    // Clean up created test documents
    await Category.deleteMany({ slug: { $regex: /^test-/ } });
    await Product.deleteMany({ partNumber: { $regex: /^TEST-/ } });
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }, 30000);

  describe('POST /api/categories', () => {
    it('should create a new category with valid data', async () => {
      const res = await request(app).post('/api/categories').send({
        name: 'Test Category Engine Parts',
        slug: 'test-category-engine-parts',
        description: 'Test category description',
        isActive: true,
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('_id');
      expect(res.body.data.name).toBe('Test Category Engine Parts');
      expect(res.body.data.slug).toBe('test-category-engine-parts');

      testCategoryId = res.body.data._id;
    });

    it('should fail when name is missing', async () => {
      const res = await request(app).post('/api/categories').send({
        description: 'Missing name',
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/name is required/i);
    });

    it('should reject duplicate slug with 409 Conflict', async () => {
      const res = await request(app).post('/api/categories').send({
        name: 'Another Category Name',
        slug: 'test-category-engine-parts', // duplicate
      });

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/category with this slug already exists/i);
    });
  });

  describe('GET /api/categories', () => {
    it('should retrieve a list of categories', async () => {
      const res = await request(app).get('/api/categories');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.count).toBeGreaterThanOrEqual(1);
    });

    it('should filter categories by isActive status', async () => {
      const res = await request(app).get('/api/categories?isActive=true');

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.forEach((cat) => {
        expect(cat.isActive).toBe(true);
      });
    });
  });

  describe('GET /api/categories/:id', () => {
    it('should retrieve a single category by ID', async () => {
      const res = await request(app).get(`/api/categories/${testCategoryId}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(testCategoryId);
    });

    it('should return 404 for a non-existent category ID', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const res = await request(app).get(`/api/categories/${nonExistentId}`);

      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not found/i);
    });

    it('should return 400 for an invalid ObjectId format', async () => {
      const res = await request(app).get('/api/categories/invalid-id-123');

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PUT /api/categories/:id', () => {
    it('should update category fields successfully', async () => {
      const res = await request(app).put(`/api/categories/${testCategoryId}`).send({
        description: 'Updated test description',
        isActive: false,
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.description).toBe('Updated test description');
      expect(res.body.data.isActive).toBe(false);
    });
  });

  describe('DELETE /api/categories/:id & Deletion Protection', () => {
    beforeAll(async () => {
      // Create a category and an associated product referencing it
      const category = await Category.create({
        name: 'Test Protected Category',
        slug: 'test-protected-category',
      });
      referencedCategoryId = category._id.toString();

      await Product.create({
        name: 'Test Referencing Part',
        partNumber: 'TEST-REF-001',
        brand: 'Yamaha',
        category: referencedCategoryId,
        price: 15000,
        stockQuantity: 5,
      });
    });

    it('should reject deletion when products reference the category', async () => {
      const res = await request(app).delete(`/api/categories/${referencedCategoryId}`);

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/associated products still reference this category/i);
    });

    it('should allow deletion when category has no associated products', async () => {
      const res = await request(app).delete(`/api/categories/${testCategoryId}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toMatch(/deleted successfully/i);

      // Verify deletion in database
      const found = await Category.findById(testCategoryId);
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

      const res = await request(app).get('/api/categories');

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Access denied/i);
    });
  });
});
