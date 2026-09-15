import express from 'express';
import { query } from '../config/db.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

// Get user quiz attempts history
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;

    const result = await query(
      `SELECT a.id, a.score, a.total_questions, a.percentage, a.feedback, a.created_at,
              q.id AS quiz_id, q.title AS quiz_title, d.id AS document_id, d.title AS document_title
       FROM attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       JOIN documents d ON d.id = q.document_id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      attempts: result.rows.map((row) => ({
        id: row.id,
        score: row.score,
        totalQuestions: row.total_questions,
        percentage: Number(row.percentage),
        feedback: row.feedback,
        quizId: row.quiz_id,
        quizTitle: row.quiz_title,
        documentId: row.document_id,
        documentTitle: row.document_title,
        createdAt: row.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
