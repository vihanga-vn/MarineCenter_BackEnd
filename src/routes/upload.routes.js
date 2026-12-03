const express = require('express');
const router = express.Router();
const devModeOnly = require('../middleware/devModeOnly');
const { uploadSingleImage } = require('../middleware/upload.middleware');
const { uploadImage } = require('../controllers/upload.controller');

// Restrict upload endpoint to dev mode until auth is implemented
router.use(devModeOnly);

router.post('/image', uploadSingleImage, uploadImage);

module.exports = router;

