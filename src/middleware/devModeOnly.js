/**
 * Middleware to restrict unauthenticated admin endpoints to development mode.
 * Blocks access in production until proper authentication and authorization (JWT/RBAC) are implemented.
 */
const devModeOnly = (req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      message:
        'Access denied: Admin endpoints are restricted in production until authentication is configured.',
    });
  }
  next();
};

module.exports = devModeOnly;
