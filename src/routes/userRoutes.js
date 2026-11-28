const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController'); 
const { authenticate, requireGroup } = require('../middlewares/authMiddleware');
const admin = [authenticate, requireGroup('Admin')];

router.post('/signup', userController.signUp);
router.post('/confirm', userController.confirm);
router.post('/login', userController.signIn);
router.get('/me', authenticate, userController.getMe);
router.get('/', ...admin, userController.getAllUsers);
router.get('/:id', ...admin, userController.getUserById);
router.post('/', ...admin, userController.createUser);
router.put('/:id', ...admin, userController.updateUser);
router.delete('/:id', ...admin, userController.deleteUser);

module.exports = router;
