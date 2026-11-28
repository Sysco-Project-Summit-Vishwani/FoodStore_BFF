const express = require('express');
const c = require('../controllers/orderController');
const { authenticate, requireGroup } = require('../middlewares/authMiddleware');

const router = express.Router();
router.use(authenticate);
router.post('/', c.createOrder);
router.get('/', c.getOrders);
router.get('/admin', requireGroup('Admin'), c.getAllOrders);
router.get('/:id', c.getOrder);
router.post('/:id/cancel', c.cancelOrder);
router.post('/:id/complete', requireGroup('Admin'), c.completeOrder);
module.exports = router;
