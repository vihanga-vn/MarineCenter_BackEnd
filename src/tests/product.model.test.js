const mongoose = require('mongoose');
const Product = require('../models/Product');

describe('Product Model Tests', () => {
  const dummyCategoryId = new mongoose.Types.ObjectId();

  describe('Validation & Field Constraints', () => {
    it('should validate a complete and valid product document', () => {
      const product = new Product({
        name: 'Yamaha Water Pump Impeller Repair Kit',
        partNumber: '6e5-w0078-01-00',
        brand: 'yamaha',
        category: dummyCategoryId,
        description: 'OEM impeller kit for V4/V6 outboard motors.',
        price: 28500,
        stockQuantity: 8,
        lowStockThreshold: 3,
        isActive: true,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeUndefined();
      expect(product.partNumber).toBe('6E5-W0078-01-00');
      expect(product.brand).toBe('Yamaha');
    });

    it('should fail validation if required fields are missing', () => {
      const product = new Product({});
      const validationError = product.validateSync();

      expect(validationError).toBeDefined();
      expect(validationError.errors.name).toBeDefined();
      expect(validationError.errors.partNumber).toBeDefined();
      expect(validationError.errors.brand).toBeDefined();
      expect(validationError.errors.category).toBeDefined();
      expect(validationError.errors.price).toBeDefined();
    });

    it('should default stockQuantity to 0 and lowStockThreshold to 5', () => {
      const product = new Product({
        name: 'Spark Plug NGK B7HS-10',
        partNumber: 'B7HS-10',
        brand: 'NGK',
        category: dummyCategoryId,
        price: 1250,
      });

      expect(product.stockQuantity).toBe(0);
      expect(product.lowStockThreshold).toBe(5);
      expect(product.isActive).toBe(true);
      expect(product.description).toBe('');
    });
  });

  describe('Price Validation (LKR Integer)', () => {
    it('should accept valid non-negative whole integer prices', () => {
      const product = new Product({
        name: 'Fuel Filter',
        partNumber: 'FF-001',
        brand: 'Mercury',
        category: dummyCategoryId,
        price: 4500,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeUndefined();
    });

    it('should accept price of 0', () => {
      const product = new Product({
        name: 'Promotional Gasket',
        partNumber: 'PG-000',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 0,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeUndefined();
    });

    it('should reject negative price', () => {
      const product = new Product({
        name: 'Fuel Filter',
        partNumber: 'FF-001',
        brand: 'Mercury',
        category: dummyCategoryId,
        price: -500,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.price).toBeDefined();
      expect(validationError.errors.price.message).toMatch(/non-negative whole integer/i);
    });

    it('should reject decimal price amounts', () => {
      const product = new Product({
        name: 'Fuel Filter',
        partNumber: 'FF-001',
        brand: 'Mercury',
        category: dummyCategoryId,
        price: 28500.5,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.price).toBeDefined();
      expect(validationError.errors.price.message).toMatch(/non-negative whole integer/i);
    });
  });

  describe('Stock Quantity & Threshold Validation', () => {
    it('should accept non-negative integer stock quantities', () => {
      const product = new Product({
        name: 'Oil Filter',
        partNumber: 'OF-100',
        brand: 'Suzuki',
        category: dummyCategoryId,
        price: 3200,
        stockQuantity: 15,
        lowStockThreshold: 4,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeUndefined();
    });

    it('should reject negative stock quantity', () => {
      const product = new Product({
        name: 'Oil Filter',
        partNumber: 'OF-100',
        brand: 'Suzuki',
        category: dummyCategoryId,
        price: 3200,
        stockQuantity: -2,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.stockQuantity).toBeDefined();
    });

    it('should reject fractional / decimal stock quantity', () => {
      const product = new Product({
        name: 'Oil Filter',
        partNumber: 'OF-100',
        brand: 'Suzuki',
        category: dummyCategoryId,
        price: 3200,
        stockQuantity: 4.75,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.stockQuantity).toBeDefined();
    });

    it('should reject negative low-stock threshold', () => {
      const product = new Product({
        name: 'Oil Filter',
        partNumber: 'OF-100',
        brand: 'Suzuki',
        category: dummyCategoryId,
        price: 3200,
        lowStockThreshold: -1,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.lowStockThreshold).toBeDefined();
    });

    it('should reject fractional low-stock threshold', () => {
      const product = new Product({
        name: 'Oil Filter',
        partNumber: 'OF-100',
        brand: 'Suzuki',
        category: dummyCategoryId,
        price: 3200,
        lowStockThreshold: 2.5,
      });

      const validationError = product.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.lowStockThreshold).toBeDefined();
    });
  });

  describe('Part Number & Brand Normalization', () => {
    it('should normalize part number and brand upon creation via setters and pre-save', () => {
      const product = new Product({
        name: 'Thermostat',
        partNumber: '  688-12411-10-00  ',
        brand: '  yamaha  ',
        category: dummyCategoryId,
        price: 8500,
      });

      expect(product.partNumber).toBe('688-12411-10-00');
      expect(product.brand).toBe('Yamaha');
    });

    it('should normalize multi-word brand to Title Case (e.g. "HONDA MARINE" -> "Honda Marine")', () => {
      const product = new Product({
        name: 'Propeller Nut Kit',
        partNumber: 'pn-1234',
        brand: 'HONDA MARINE',
        category: dummyCategoryId,
        price: 5500,
      });

      expect(product.brand).toBe('Honda Marine');
      expect(product.partNumber).toBe('PN-1234');
    });

    it('should normalize brand and part number in pre-update hooks', () => {
      const updateObj = {
        brand: '  volvo penta  ',
        partNumber: '  vp-990-a  ',
      };
      const queryContext = {
        getUpdate: () => updateObj,
      };

      Product.normalizeUpdate.call(queryContext, () => {});

      const update = queryContext.getUpdate();
      expect(update.brand).toBe('Volvo Penta');
      expect(update.partNumber).toBe('VP-990-A');
    });

    it('should normalize $set brand and part number in pre-update hooks', () => {
      const updateObj = {
        $set: {
          brand: 'tohatsu',
          partNumber: '3b2-65021-1',
        },
      };
      const queryContext = {
        getUpdate: () => updateObj,
      };

      Product.normalizeUpdate.call(queryContext, () => {});

      const update = queryContext.getUpdate();
      expect(update.$set.brand).toBe('Tohatsu');
      expect(update.$set.partNumber).toBe('3B2-65021-1');
    });
  });

  describe('Virtual Properties & Serialization', () => {
    it('should correctly calculate inStock and isLowStock when out of stock', () => {
      const product = new Product({
        name: 'Impeller',
        partNumber: 'IMP-01',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 4000,
        stockQuantity: 0,
        lowStockThreshold: 5,
      });

      expect(product.inStock).toBe(false);
      expect(product.isLowStock).toBe(false);
    });

    it('should correctly calculate inStock and isLowStock when low stock', () => {
      const product = new Product({
        name: 'Impeller',
        partNumber: 'IMP-01',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 4000,
        stockQuantity: 3,
        lowStockThreshold: 5,
      });

      expect(product.inStock).toBe(true);
      expect(product.isLowStock).toBe(true);
    });

    it('should correctly calculate inStock and isLowStock when exactly at threshold', () => {
      const product = new Product({
        name: 'Impeller',
        partNumber: 'IMP-01',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 4000,
        stockQuantity: 5,
        lowStockThreshold: 5,
      });

      expect(product.inStock).toBe(true);
      expect(product.isLowStock).toBe(true);
    });

    it('should correctly calculate inStock and isLowStock when adequately stocked', () => {
      const product = new Product({
        name: 'Impeller',
        partNumber: 'IMP-01',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 4000,
        stockQuantity: 12,
        lowStockThreshold: 5,
      });

      expect(product.inStock).toBe(true);
      expect(product.isLowStock).toBe(false);
    });

    it('should serialize virtuals to JSON automatically', () => {
      const product = new Product({
        name: 'Impeller',
        partNumber: 'IMP-01',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 4000,
        stockQuantity: 2,
        lowStockThreshold: 5,
      });

      const json = product.toJSON();
      expect(json.inStock).toBe(true);
      expect(json.isLowStock).toBe(true);
      expect(json.__v).toBeUndefined();
    });

    it('should support calculateStockStatus static method for plain objects from lean() queries', () => {
      const leanDoc = {
        stockQuantity: 4,
        lowStockThreshold: 5,
      };

      const status = Product.calculateStockStatus(leanDoc);
      expect(status.inStock).toBe(true);
      expect(status.isLowStock).toBe(true);

      const outOfStockLean = { stockQuantity: 0, lowStockThreshold: 5 };
      expect(Product.calculateStockStatus(outOfStockLean)).toEqual({
        inStock: false,
        isLowStock: false,
      });

      const normalStockLean = { stockQuantity: 20, lowStockThreshold: 5 };
      expect(Product.calculateStockStatus(normalStockLean)).toEqual({
        inStock: true,
        isLowStock: false,
      });
    });

    it('should support instance method getStockStatus()', () => {
      const product = new Product({
        name: 'Impeller',
        partNumber: 'IMP-01',
        brand: 'Yamaha',
        category: dummyCategoryId,
        price: 4000,
        stockQuantity: 3,
        lowStockThreshold: 5,
      });

      expect(product.getStockStatus()).toEqual({
        inStock: true,
        isLowStock: true,
      });
    });
  });

  describe('Schema Indexes', () => {
    it('should define a compound unique index on { partNumber: 1, brand: 1 }', () => {
      const indexes = Product.schema.indexes();
      const compoundUniqueIndex = indexes.find(
        (idx) => idx[0].partNumber === 1 && idx[0].brand === 1
      );

      expect(compoundUniqueIndex).toBeDefined();
      expect(compoundUniqueIndex[1].unique).toBe(true);
    });

    it('should not define an individual unique index on partNumber alone', () => {
      const indexes = Product.schema.indexes();
      const partNumberAloneUnique = indexes.find(
        (idx) =>
          Object.keys(idx[0]).length === 1 && idx[0].partNumber === 1 && idx[1]?.unique === true
      );

      expect(partNumberAloneUnique).toBeUndefined();
    });

    it('should define the full-text search index with appropriate weights', () => {
      const indexes = Product.schema.indexes();
      const textIndex = indexes.find((idx) => idx[0].partNumber === 'text');

      expect(textIndex).toBeDefined();
      expect(textIndex[1].name).toBe('ProductTextIndex');
      expect(textIndex[1].weights).toEqual({
        partNumber: 10,
        name: 5,
        brand: 3,
        description: 1,
      });
    });

    it('should define category browsing and inventory indexes', () => {
      const indexes = Product.schema.indexes();

      const categoryBrowseIndex = indexes.find(
        (idx) => idx[0].category === 1 && idx[0].isActive === 1 && idx[0].price === 1
      );
      expect(categoryBrowseIndex).toBeDefined();

      const brandActiveIndex = indexes.find((idx) => idx[0].brand === 1 && idx[0].isActive === 1);
      expect(brandActiveIndex).toBeDefined();

      const inventoryIndex = indexes.find(
        (idx) => idx[0].stockQuantity === 1 && idx[0].isActive === 1
      );
      expect(inventoryIndex).toBeDefined();
    });
  });
});
