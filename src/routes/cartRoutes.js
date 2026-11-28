const express = require('express');
const c = require('../controllers/cartController');
const { authenticate } = require('../middlewares/authMiddleware');

const router = express.Router();
router.use(authenticate);

router.get('/', c.getCart);
router.post('/items', c.addItem);
router.put('/items/:productId', c.setQuantity);
router.delete('/items/:productId', c.removeItem);
router.delete('/', c.clear);

module.exports = router;