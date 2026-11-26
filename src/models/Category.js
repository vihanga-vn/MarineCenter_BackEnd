const mongoose = require('mongoose');

/**
 * Generate a URL-friendly slug from a string
 * @param {string} text
 * @returns {string}
 */
const generateSlug = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-') // replace whitespace and underscores with hyphen
    .replace(/[^a-z0-9-]/g, '') // remove non-alphanumeric except hyphens
    .replace(/-+/g, '-') // collapse multiple hyphens
    .replace(/^-+|-+$/g, ''); // trim leading/trailing hyphens
};

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters long'],
      maxlength: [100, 'Category name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Category slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      default: function () {
        return generateSlug(this.name);
      },
      set: function (val) {
        return generateSlug(val);
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Category description cannot exceed 1000 characters'],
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
// Note: slug unique index is already defined via `unique: true` on the field
categorySchema.index({ isActive: 1 });

// Pre-validate hook: ensure slug is generated if name was set or changed
categorySchema.pre('validate', function (next) {
  if (!this.slug && this.name) {
    this.slug = generateSlug(this.name);
  }
  if (next) next();
});

// Helper static method: verify if category can be safely deleted
categorySchema.statics.canDelete = async function (categoryId) {
  const Product = mongoose.models.Product || mongoose.model('Product');
  const count = await Product.countDocuments({ category: categoryId });
  return count === 0;
};

// Pre-deleteOne hook to enforce category deletion protection
categorySchema.pre('deleteOne', { document: true, query: false }, async function (next) {
  const Product = mongoose.models.Product || mongoose.model('Product');
  const count = await Product.countDocuments({ category: this._id });
  if (count > 0) {
    throw new Error(
      'Cannot delete category: associated products still reference this category. Deactivate using isActive instead.'
    );
  }
  if (next) next();
});

categorySchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
