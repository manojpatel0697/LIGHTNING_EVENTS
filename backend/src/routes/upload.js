const express = require('express');
const path = require('path');
const { protect } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/upload/image
// @access  Private
router.post('/image', protect, async (req, res) => {
  try {
    const { upload, uploadToCloudinary } = require('../config/cloudinary');

    const uploadMiddleware = upload.single('image');
    uploadMiddleware(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ success: false, message: err.message });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No image file provided' });
      }

      try {
        // Try Cloudinary upload
        if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY) {
          const result = await uploadToCloudinary(req.file.path);
          return res.json({
            success: true,
            message: 'Image uploaded successfully',
            image: {
              url: result.secure_url,
              publicId: result.public_id,
            },
          });
        }

        // Fallback: serve from local uploads
        const localUrl = `/uploads/${req.file.filename}`;
        return res.json({
          success: true,
          message: 'Image saved locally',
          image: {
            url: localUrl,
            publicId: req.file.filename,
          },
        });
      } catch (cloudErr) {
        console.error('Cloudinary upload error:', cloudErr.message);
        // Fallback to local
        const localUrl = `/uploads/${req.file.filename}`;
        return res.json({
          success: true,
          message: 'Image saved locally (Cloudinary unavailable)',
          image: {
            url: localUrl,
            publicId: req.file.filename,
          },
        });
      }
    });
  } catch (error) {
    console.error('Upload route error:', error);
    res.status(500).json({ success: false, message: 'Upload failed', error: error.message });
  }
});

module.exports = router;
