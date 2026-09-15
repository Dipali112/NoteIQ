import { query } from '../config/db.js';

export const getQuizById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Verify quiz ownership
    const quizResult = await query(
      `SELECT q.id, q.document_id, q.title, q.total_questions, q.created_at, d.title AS document_title
       FROM quizzes q
       JOIN documents d ON d.id = q.document_id
       WHERE q.id = $1 AND q.user_id = $2`,
      [id, userId]
    );

    if (quizResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Quiz not found or access denied.',
      });
    }

    const quiz = quizResult.rows[0];

    // Get questions
    const questionsResult = await query(
      `SELECT id, question_text, options
       FROM questions
       WHERE quiz_id = $1
       ORDER BY id ASC`,
      [id]
    );

    const questions = questionsResult.rows.map((row) => ({
      id: row.id,
      questionText: row.question_text,
      options: typeof row.options === 'string' ? JSON.parse(row.options) : row.options,
    }));

    res.status(200).json({
      success: true,
      quiz: {
        id: quiz.id,
        documentId: quiz.document_id,
        documentTitle: quiz.document_title,
        title: quiz.title,
        totalQuestions: quiz.total_questions,
        createdAt: quiz.created_at,
        questions,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const submitQuizAttempt = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { userAnswers } = req.body; // Map of questionId -> selectedOption

    if (!userAnswers || typeof userAnswers !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Invalid submission data. userAnswers object is required.',
      });
    }

    // Verify quiz ownership
    const quizResult = await query(
      `SELECT q.id, q.document_id, q.title, q.total_questions
       FROM quizzes q
       WHERE q.id = $1 AND q.user_id = $2`,
      [id, userId]
    );

    if (quizResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Quiz not found or access denied.',
      });
    }

    // Fetch all correct answers and explanations from DB
    const questionsResult = await query(
      `SELECT id, question_text, options, correct_answer, explanation
       FROM questions
       WHERE quiz_id = $1
       ORDER BY id ASC`,
      [id]
    );

    const dbQuestions = questionsResult.rows;
    let score = 0;
    const totalQuestions = dbQuestions.length;
    const detailedResults = [];

    dbQuestions.forEach((q) => {
      const selectedOption = userAnswers[q.id] || null;
      const optionsArray = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
      const isCorrect = selectedOption && selectedOption.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();

      if (isCorrect) {
        score += 1;
      }

      detailedResults.push({
        questionId: q.id,
        questionText: q.question_text,
        options: optionsArray,
        selectedAnswer: selectedOption,
        correctAnswer: q.correct_answer,
        isCorrect,
        explanation: q.explanation,
      });
    });

    const percentage = Number(((score / Math.max(totalQuestions, 1)) * 100).toFixed(2));

    // Determine performance feedback based on score
    let feedback = '';
    if (percentage >= 90) {
      feedback = '🏆 Outstanding Mastery! You have an exceptional grasp of this study material.';
    } else if (percentage >= 75) {
      feedback = '🌟 Great Job! Solid comprehension of core concepts with minor points to review.';
    } else if (percentage >= 60) {
      feedback = '👍 Good Effort! You passed, but recommend reviewing missed questions before exams.';
    } else {
      feedback = '📖 Needs Review! Re-read the document summary and notes, then try the quiz again.';
    }

    // Record attempt in database
    const attemptResult = await query(
      `INSERT INTO attempts (quiz_id, user_id, score, total_questions, percentage, answers, feedback)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, created_at`,
      [id, userId, score, totalQuestions, percentage, JSON.stringify(userAnswers), feedback]
    );

    const attempt = attemptResult.rows[0];

    res.status(200).json({
      success: true,
      message: 'Quiz attempt evaluated successfully!',
      attempt: {
        id: attempt.id,
        quizId: Number(id),
        score,
        totalQuestions,
        percentage,
        feedback,
        createdAt: attempt.created_at,
        results: detailedResults,
      },
    });
  } catch (err) {
    next(err);
  }
};
