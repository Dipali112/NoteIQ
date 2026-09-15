import { query } from '../config/db.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // 1. Total Documents Count
    const docsCountResult = await query(
      'SELECT COUNT(*)::int AS count FROM documents WHERE user_id = $1',
      [userId]
    );
    const totalDocuments = docsCountResult.rows[0].count;

    // 2. Total Quizzes Count
    const quizzesCountResult = await query(
      'SELECT COUNT(*)::int AS count FROM quizzes WHERE user_id = $1',
      [userId]
    );
    const totalQuizzes = quizzesCountResult.rows[0].count;

    // 3. Total Attempts & Average Score
    const attemptsAggResult = await query(
      `SELECT COUNT(*)::int AS total_attempts,
              COALESCE(AVG(percentage), 0)::numeric(5,2) AS avg_score
       FROM attempts
       WHERE user_id = $1`,
      [userId]
    );
    const totalAttempts = attemptsAggResult.rows[0].total_attempts;
    const averageScore = Number(attemptsAggResult.rows[0].avg_score);

    // 4. Recent Attempts with Quiz and Document Info
    const recentAttemptsResult = await query(
      `SELECT a.id, a.score, a.total_questions, a.percentage, a.feedback, a.created_at,
              q.title AS quiz_title, d.title AS document_title, d.id AS document_id
       FROM attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       JOIN documents d ON d.id = q.document_id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC
       LIMIT 5`,
      [userId]
    );

    // 5. Score Trend Data for Recharts (Last 10 attempts chronologically)
    const trendResult = await query(
      `SELECT a.id, a.percentage, a.score, a.total_questions, a.created_at,
              q.title AS quiz_title
       FROM attempts a
       JOIN quizzes q ON q.id = a.quiz_id
       WHERE a.user_id = $1
       ORDER BY a.created_at ASC
       LIMIT 10`,
      [userId]
    );

    const scoreTrends = trendResult.rows.map((row) => ({
      attemptId: row.id,
      quizTitle: row.quiz_title,
      score: row.score,
      total: row.total_questions,
      percentage: Number(row.percentage),
      date: new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    }));

    // 6. Documents List for Quick Access Cards
    const documentsResult = await query(
      `SELECT d.id, d.title, d.file_name, d.created_at,
              q.id AS quiz_id,
              (SELECT MAX(percentage) FROM attempts WHERE quiz_id = q.id) AS max_score
       FROM documents d
       LEFT JOIN quizzes q ON q.document_id = d.id
       WHERE d.user_id = $1
       ORDER BY d.created_at DESC
       LIMIT 6`,
      [userId]
    );

    res.status(200).json({
      success: true,
      stats: {
        totalDocuments,
        totalQuizzes,
        totalAttempts,
        averageScore,
      },
      recentAttempts: recentAttemptsResult.rows.map((row) => ({
        id: row.id,
        score: row.score,
        totalQuestions: row.total_questions,
        percentage: Number(row.percentage),
        feedback: row.feedback,
        quizTitle: row.quiz_title,
        documentTitle: row.document_title,
        documentId: row.document_id,
        createdAt: row.created_at,
      })),
      scoreTrends,
      documents: documentsResult.rows.map((row) => ({
        id: row.id,
        title: row.title,
        fileName: row.file_name,
        createdAt: row.created_at,
        quizId: row.quiz_id,
        highestScore: row.max_score ? Number(row.max_score) : null,
      })),
    });
  } catch (err) {
    next(err);
  }
};
