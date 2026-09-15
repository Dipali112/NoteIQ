import express from 'express';
import { getQuizById, submitQuizAttempt } from '../controllers/quizController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

router.get('/:id', getQuizById);
router.post('/:id/attempt', submitQuizAttempt);

export default router;
