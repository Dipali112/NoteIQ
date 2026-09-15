import { query } from '../config/db.js';
import { answerQuestionWithRAG } from '../services/ragService.js';

export const askDocumentQuestion = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { question } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a non-empty question to ask about your notes.',
      });
    }

    // Verify document ownership & title
    const docResult = await query(
      'SELECT id, title FROM documents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (docResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found or access denied.',
      });
    }

    const document = docResult.rows[0];

    // Perform Grounded RAG lookup and LLM completion
    const ragResult = await answerQuestionWithRAG(document.id, document.title, question.trim());

    res.status(200).json({
      success: true,
      documentId: document.id,
      documentTitle: document.title,
      question: question.trim(),
      answer: ragResult.answer,
      citations: ragResult.citations,
    });
  } catch (err) {
    next(err);
  }
};
