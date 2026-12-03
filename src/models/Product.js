const mongoose = require('mongoose');

/**
 * Normalize brand name to canonical Title Case representation
 * e.g., "yamaha" -> "Yamaha", "HONDA MARINE" -> "Honda Marine"
 * @param {string} brand
 * @returns {string}
 */
const normalizeBrand = (brand) => {
  if (typeof brand !== 'string') return brand;
  const trimmed = brand.trim();
  if (!trimmed) return trimmed;
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

/**
 * Normalize part number to trimmed uppercase format
 * e.g., "6e5-w0078-01-00" -> "6E5-W0078-01-00"
 * @param {string} partNumber
 * @returns {string}
 */
const normalizePartNumber = (partNumber) => {
  if (typeof partNumber !== 'string') return partNumber;
  return partNumber.trim().toUpperCase();
};

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters long'],
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },
    partNumber: {
      type: String,
      required: [true, 'Part number is required'],
      trim: true,
      set: normalizePartNumber,
    },
    brand: {
      type: String,
      required: [true, 'Brand is required'],
      trim: true,
      minlength: [2, 'Brand must be at least 2 characters long'],
      maxlength: [100, 'Brand cannot exceed 100 characters'],
      set: normalizeBrand,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category reference is required'],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [3000, 'Product description cannot exceed 3000 characters'],
      default: '',
    },
    image: {
      url: {
        type: String,
        default: null,
      },
      publicId: {
        type: String,
        default: null,
      },
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      validate: {
        validator: function (val) {
          return Number.isInteger(val) && val >= 0;
        },
        message: 'Price must be a non-negative whole integer in LKR',
      },
    },
    stockQuantity: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      default: 0,
      validate: {
        validator: function (val) {
          return Number.isInteger(val) && val >= 0;
        },
        message: 'Stock quantity must be a non-negative integer',
      },
    },
    lowStockThreshold: {
      type: Number,
      required: [true, 'Low-stock threshold is required'],
      default: 5,
      validate: {
        validator: function (val) {
          return Number.isInteger(val) && val >= 0;
        },
        message: 'Low-stock threshold must be a non-negative integer',
      },
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
// 1. Compound unique index: part number is unique PER BRAND
productSchema.index({ partNumber: 1, brand: 1 }, { unique: true });

// 2. Full-text search index
productSchema.index(
  {
    partNumber: 'text',
    name: 'text',
    brand: 'text',
    description: 'text',
  },
  {
    weights: {
      partNumber: 10,
      name: 5,
      brand: 3,
      description: 1,
    },
    name: 'ProductTextIndex',
  }
);

// 3. Category browsing index with active status and price sorting
productSchema.index({ category: 1, isActive: 1, price: 1 });

// 4. Brand filtering index with active status
productSchema.index({ brand: 1, isActive: 1 });

// 5. Admin inventory filtering index
productSchema.index({ stockQuantity: 1, isActive: 1 });

// Virtuals
productSchema.virtual('inStock').get(function () {
  return typeof this.stockQuantity === 'number' && this.stockQuantity > 0;
});

productSchema.virtual('isLowStock').get(function () {
  if (typeof this.stockQuantity !== 'number' || this.stockQuantity <= 0) {
    return false;
  }
  const threshold = typeof this.lowStockThreshold === 'number' ? this.lowStockThreshold : 5;
  return this.stockQuantity <= threshold;
});

// Virtual serialization configuration
productSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

productSchema.set('toObject', {
  virtuals: true,
});

// Pre-save normalization hook
productSchema.pre('save', function (next) {
  if (this.brand) {
    this.brand = normalizeBrand(this.brand);
  }
  if (this.partNumber) {
    this.partNumber = normalizePartNumber(this.partNumber);
  }
  if (next) next();
});

// Pre-update normalization hook function
const normalizeUpdate = function (next) {
  const update = this.getUpdate();
  if (!update) {
    return next ? next() : undefined;
  }

  if (update.brand) {
    update.brand = normalizeBrand(update.brand);
  }
  if (update.$set && update.$set.brand) {
    update.$set.brand = normalizeBrand(update.$set.brand);
  }

  if (update.partNumber) {
    update.partNumber = normalizePartNumber(update.partNumber);
  }
  if (update.$set && update.$set.partNumber) {
    update.$set.partNumber = normalizePartNumber(update.$set.partNumber);
  }

  if (next) next();
};

productSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], normalizeUpdate);

/**
 * Calculate stock status for plain JavaScript objects (e.g. from .lean() queries)
 * @param {Object} product - Product plain object or document
 * @returns {{ inStock: boolean, isLowStock: boolean }}
 */
productSchema.statics.calculateStockStatus = function (product) {
  const stockQuantity =
    product && typeof product.stockQuantity === 'number' ? product.stockQuantity : 0;
  const lowStockThreshold =
    product && typeof product.lowStockThreshold === 'number' ? product.lowStockThreshold : 5;

  const inStock = stockQuantity > 0;
  const isLowStock = stockQuantity > 0 && stockQuantity <= lowStockThreshold;

  return { inStock, isLowStock };
};

/**
 * Instance method providing consistent stock status
 * @returns {{ inStock: boolean, isLowStock: boolean }}
 */
productSchema.methods.getStockStatus = function () {
  return productSchema.statics.calculateStockStatus(this);
};

const Product = mongoose.model('Product', productSchema);

Product.normalizeBrand = normalizeBrand;
Product.normalizePartNumber = normalizePartNumber;
Product.normalizeUpdate = normalizeUpdate;

module.exports = Product;
