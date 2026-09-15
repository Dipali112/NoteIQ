import express from 'express';
import { signup, login, getMe } from '../controllers/authController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/signup', authRateLimiter, signup);
router.post('/login', authRateLimiter, login);
router.get('/me', verifyToken, getMe);

export default router;
