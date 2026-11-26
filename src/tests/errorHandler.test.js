const { errorHandler } = require('../middleware/errorHandler');

describe('Error Handler Middleware Tests', () => {
  let mockRequest;
  let mockResponse;
  let nextFunction;

  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      statusCode: 200,
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    nextFunction = jest.fn();
  });

  describe('MongoDB Duplicate Key Errors (E11000)', () => {
    it('should convert duplicate partNumber & brand error into 409 with clear message', () => {
      const duplicateError = {
        name: 'MongoServerError',
        code: 11000,
        keyPattern: { partNumber: 1, brand: 1 },
        keyValue: { partNumber: '6E5-W0078-01-00', brand: 'Yamaha' },
      };

      errorHandler(duplicateError, mockRequest, mockResponse, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(409);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'Another product with this part number already exists under this brand.',
        })
      );
    });

    it('should convert duplicate email error into 409 with clear message', () => {
      const duplicateEmailError = {
        name: 'MongoServerError',
        code: 11000,
        keyPattern: { email: 1 },
        keyValue: { email: 'sunil@example.com' },
      };

      errorHandler(duplicateEmailError, mockRequest, mockResponse, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(409);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'A user with this email already exists.',
        })
      );
    });

    it('should convert duplicate slug error into 409 with clear message', () => {
      const duplicateSlugError = {
        name: 'MongoServerError',
        code: 11000,
        keyPattern: { slug: 1 },
        keyValue: { slug: 'outboard-engine-parts' },
      };

      errorHandler(duplicateSlugError, mockRequest, mockResponse, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(409);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'A category with this slug already exists.',
        })
      );
    });
  });

  describe('Mongoose Validation & Cast Errors', () => {
    it('should convert Mongoose ValidationError into 400 Bad Request', () => {
      const validationError = {
        name: 'ValidationError',
        errors: {
          price: { message: 'Price must be a non-negative whole integer in LKR' },
          stockQuantity: {
            message: 'Stock quantity must be a non-negative integer',
          },
        },
      };

      errorHandler(validationError, mockRequest, mockResponse, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('Price must be a non-negative whole integer in LKR'),
        })
      );
    });

    it('should convert Mongoose CastError into 400 Bad Request', () => {
      const castError = {
        name: 'CastError',
        path: '_id',
        value: 'invalid-id-format',
      };

      errorHandler(castError, mockRequest, mockResponse, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'Resource not found: invalid _id',
        })
      );
    });
  });
});
