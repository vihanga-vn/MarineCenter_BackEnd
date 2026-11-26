const User = require('../models/User');

describe('User Model Tests', () => {
  describe('Validation & Field Constraints', () => {
    it('should validate a complete and valid user document', () => {
      const validUser = new User({
        name: 'Sunil Fernando',
        email: 'sunil@example.com',
        password: 'securePassword123',
        role: 'customer',
        isActive: true,
      });

      const validationError = validUser.validateSync();
      expect(validationError).toBeUndefined();
    });

    it('should default role to "customer"', () => {
      const user = new User({
        name: 'Nimal Silva',
        email: 'nimal@example.com',
        password: 'password123',
      });

      expect(user.role).toBe('customer');
      expect(user.isActive).toBe(true);
    });

    it('should fail validation if required fields are missing', () => {
      const user = new User({});
      const validationError = user.validateSync();

      expect(validationError).toBeDefined();
      expect(validationError.errors.name).toBeDefined();
      expect(validationError.errors.email).toBeDefined();
      expect(validationError.errors.password).toBeDefined();
    });

    it('should reject invalid email format', () => {
      const user = new User({
        name: 'Kamal Perera',
        email: 'invalid-email-address',
        password: 'password123',
      });

      const validationError = user.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.email).toBeDefined();
      expect(validationError.errors.email.message).toMatch(/valid email/i);
    });

    it('should reject passwords shorter than 8 characters', () => {
      const user = new User({
        name: 'Kamal Perera',
        email: 'kamal@example.com',
        password: 'short',
      });

      const validationError = user.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.password).toBeDefined();
      expect(validationError.errors.password.message).toMatch(/at least 8 characters/i);
    });

    it('should reject invalid roles', () => {
      const user = new User({
        name: 'Super User',
        email: 'super@example.com',
        password: 'password123',
        role: 'superadmin',
      });

      const validationError = user.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.role).toBeDefined();
    });

    it('should normalize email to lowercase and trim whitespace', () => {
      const user = new User({
        name: 'Sunil Fernando',
        email: '  SUNIL.FERNANDO@Example.COM  ',
        password: 'securePassword123',
      });

      expect(user.email).toBe('sunil.fernando@example.com');
    });
  });

  describe('Password Hashing & Comparison', () => {
    it('should hash password via pre-save hook and compare correctly', async () => {
      const user = new User({
        name: 'Sunil Fernando',
        email: 'sunil@example.com',
        password: 'mySecretPassword123',
      });

      // Emulate Mongoose pre-save hook execution
      const preSaveHooks = User.schema.s.hooks._pres.get('save');
      expect(preSaveHooks).toBeDefined();

      for (const hook of preSaveHooks) {
        await hook.fn.call(user, () => {});
      }

      // Password should now be hashed
      expect(user.password).not.toBe('mySecretPassword123');
      expect(user.password).toMatch(/^\$2[aby]\$\d+\$/);

      // comparePassword method
      const isMatch = await user.comparePassword('mySecretPassword123');
      expect(isMatch).toBe(true);

      const isNotMatch = await user.comparePassword('wrongPassword');
      expect(isNotMatch).toBe(false);
    });

    it('should not re-hash password if it is not modified', async () => {
      const user = new User({
        name: 'Sunil Fernando',
        email: 'sunil@example.com',
        password: 'mySecretPassword123',
      });

      const preSaveHooks = User.schema.s.hooks._pres.get('save');
      for (const hook of preSaveHooks) {
        await hook.fn.call(user, () => {});
      }

      const initialHash = user.password;

      // Mock isModified to return false (password wasn't touched)
      user.isModified = jest.fn().mockReturnValue(false);

      for (const hook of preSaveHooks) {
        await hook.fn.call(user, () => {});
      }

      expect(user.password).toBe(initialHash);
    });

    it('should exclude password from toJSON output', () => {
      const user = new User({
        name: 'Sunil Fernando',
        email: 'sunil@example.com',
        password: 'hashedPasswordPlaceholder',
      });

      const json = user.toJSON();
      expect(json.password).toBeUndefined();
      expect(json.__v).toBeUndefined();
      expect(json.name).toBe('Sunil Fernando');
    });
  });

  describe('Schema Indexes', () => {
    it('should define a unique index on email', () => {
      const indexes = User.schema.indexes();
      const emailIndex = indexes.find((idx) => idx[0].email === 1);

      expect(emailIndex).toBeDefined();
      expect(emailIndex[1].unique).toBe(true);
    });

    it('should define an index on isActive and role', () => {
      const indexes = User.schema.indexes();
      const statusRoleIndex = indexes.find((idx) => idx[0].isActive === 1 && idx[0].role === 1);

      expect(statusRoleIndex).toBeDefined();
    });
  });
});
