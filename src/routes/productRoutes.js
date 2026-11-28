const express = require('express');
const multer = require('multer');
const productController = require('../controllers/productController');
const router = express.Router();
const { authenticate, requireGroup } = require('../middlewares/authMiddleware');
const admin = [authenticate, requireGroup('Admin')];
const upload = multer({
  storage: multer.memoryStorage(),               
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return cb(null, true);
    const err = new Error('Only jpeg, png or webp images are allowed');
    err.status = 400;
    cb(err);
  },
});

router.get('/', productController.getAllProducts);
router.get('/:id', productController.getProductById);
router.post('/', ...admin, upload.single('image'), productController.createProduct);
router.post('/:id/restock', ...admin, productController.restockProduct);
router.put('/:id', ...admin, upload.single('image'), productController.updateProduct);
router.delete('/:id', ...admin, productController.deleteProduct);

module.exports = router;