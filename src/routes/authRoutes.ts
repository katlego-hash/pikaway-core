import { Router } from 'express';
import { register, login } from '../controllers/authController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router();

// Public routes
router.post('/register', register);
router.post('/login', login);

// Protected routes (example)
router.get('/profile', authenticate, (req: any, res) => {
  res.json({ message: 'User profile retrieved successfully', user: req.user });
});

// Admin only route (example)
router.get('/admin', authenticate, authorize(['admin']), (req, res) => {
  res.json({ message: 'Admin dashboard access granted' });
});

export default router;
