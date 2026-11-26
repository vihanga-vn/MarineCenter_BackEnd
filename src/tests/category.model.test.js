const Category = require('../models/Category');

describe('Category Model Tests', () => {
  describe('Validation & Field Constraints', () => {
    it('should validate a valid category document and auto-generate slug', () => {
      const category = new Category({
        name: 'Outboard Engine Parts',
      });

      const validationError = category.validateSync();
      expect(validationError).toBeUndefined();
      expect(category.slug).toBe('outboard-engine-parts');
      expect(category.isActive).toBe(true);
      expect(category.description).toBe('');
      expect(category.image.url).toBeNull();
      expect(category.image.publicId).toBeNull();
    });

    it('should accept custom slug and normalize it', () => {
      const category = new Category({
        name: 'Outboard Engine Parts',
        slug: '  CUSTOM-SLUG_PARTS  ',
      });

      const validationError = category.validateSync();
      expect(validationError).toBeUndefined();
      expect(category.slug).toBe('custom-slug-parts');
    });

    it('should fail validation if name is missing', () => {
      const category = new Category({});
      const validationError = category.validateSync();

      expect(validationError).toBeDefined();
      expect(validationError.errors.name).toBeDefined();
    });

    it('should fail validation if name is shorter than 2 characters', () => {
      const category = new Category({ name: 'A' });
      const validationError = category.validateSync();

      expect(validationError).toBeDefined();
      expect(validationError.errors.name).toBeDefined();
    });

    it('should strip __v in toJSON', () => {
      const category = new Category({
        name: 'Electrical Systems',
      });

      const json = category.toJSON();
      expect(json.__v).toBeUndefined();
      expect(json.name).toBe('Electrical Systems');
    });
  });

  describe('Schema Indexes', () => {
    it('should define a unique index on slug', () => {
      const indexes = Category.schema.indexes();
      const slugIndex = indexes.find((idx) => idx[0].slug === 1);

      expect(slugIndex).toBeDefined();
      expect(slugIndex[1].unique).toBe(true);
    });

    it('should define an index on isActive', () => {
      const indexes = Category.schema.indexes();
      const activeIndex = indexes.find((idx) => idx[0].isActive === 1);

      expect(activeIndex).toBeDefined();
    });

    it('should not define a unique index on name', () => {
      const indexes = Category.schema.indexes();
      const nameIndex = indexes.find((idx) => idx[0].name === 1);

      expect(nameIndex).toBeUndefined();
    });
  });
});
