const net = require('net');

const PRIVATE_IPV4_PREFIXES = [
  /^10\./,
  /^127\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
];

/**
 * Check if a hostname is localhost or a private/loopback IP to prevent SSRF-style unsafe URLs.
 * @param {string} hostname
 * @returns {boolean}
 */
const isPrivateOrLocalHost = (hostname) => {
  if (!hostname) return true;
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local') || lower === '::1' || lower === '[::1]') {
    return true;
  }
  if (net.isIPv4(lower)) {
    return PRIVATE_IPV4_PREFIXES.some((regex) => regex.test(lower));
  }
  return false;
};

/**
 * Validate an image URL string.
 * @param {string} url
 * @returns {{ valid: boolean, normalizedUrl?: string, message?: string }}
 */
const validateImageUrl = (url) => {
  if (url === null || url === undefined || url === '') {
    return { valid: true, normalizedUrl: null };
  }

  if (typeof url !== 'string') {
    return { valid: false, message: 'Image URL must be a string.' };
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: null };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, message: 'Invalid image URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, message: 'Image URL must use http or https protocol.' };
  }

  if (isPrivateOrLocalHost(parsed.hostname)) {
    return { valid: false, message: 'Local or private network image URLs are not permitted.' };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
};

/**
 * Normalize an incoming image object ({ url, publicId }) from request body.
 * Never invents a Cloudinary publicId for external URLs.
 * @param {Object|null|undefined} imageInput
 * @returns {{ valid: boolean, image?: { url: string|null, publicId: string|null }, message?: string }}
 */
const normalizeImagePayload = (imageInput) => {
  if (imageInput === undefined) {
    return { valid: true, image: undefined };
  }

  if (imageInput === null) {
    return { valid: true, image: { url: null, publicId: null } };
  }

  if (typeof imageInput !== 'object' || Array.isArray(imageInput)) {
    return {
      valid: false,
      message: 'Image must be an object containing url and optional publicId.',
    };
  }

  const urlCheck = validateImageUrl(imageInput.url);
  if (!urlCheck.valid) {
    return { valid: false, message: urlCheck.message };
  }

  if (!urlCheck.normalizedUrl) {
    return { valid: true, image: { url: null, publicId: null } };
  }

  let publicId = null;
  if (
    typeof imageInput.publicId === 'string' &&
    imageInput.publicId.trim() &&
    urlCheck.normalizedUrl.includes('res.cloudinary.com')
  ) {
    publicId = imageInput.publicId.trim();
  }

  return {
    valid: true,
    image: {
      url: urlCheck.normalizedUrl,
      publicId,
    },
  };
};

module.exports = {
  isPrivateOrLocalHost,
  validateImageUrl,
  normalizeImagePayload,
};
