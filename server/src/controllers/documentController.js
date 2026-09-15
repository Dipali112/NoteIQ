import pgvector from 'pgvector/pg';
import { query } from '../config/db.js';
import { extractTextFromFile } from '../services/pdfService.js';
import { generateSummaryAndQuiz } from '../services/aiService.js';
import { chunkText, generateBatchEmbeddings } from '../services/embeddingService.js';

export const uploadDocument = async (req, res, next) => {
  try {
    const userId = req.user.id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No study document uploaded. Please attach a PDF (.pdf) or Text (.txt) file.',
      });
    }

    const { originalname, size, mimetype } = req.file;
    const documentTitle = req.body.title || originalname.replace(/\.[^/.]+$/, '');

    // 1. Extract raw text from file
    const rawText = await extractTextFromFile(req.file);
    const wordCount = rawText.split(/\s+/).length;

    // 2. Insert document metadata into database
    const docResult = await query(
      `INSERT INTO documents (user_id, title, file_name, file_type, file_size, raw_text, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'processing')
       RETURNING id, title, file_name, file_type, file_size, created_at`,
      [userId, documentTitle, originalname, mimetype, size, rawText]
    );

    const document = docResult.rows[0];
    const documentId = document.id;

    // 3. Chunk text & store vectors in document_chunks for RAG
    const textChunks = chunkText(rawText);
    const embeddings = await generateBatchEmbeddings(textChunks);

    for (let i = 0; i < textChunks.length; i++) {
      const chunkContent = textChunks[i];
      const vectorVal = pgvector.toSql(embeddings[i]);

      try {
        await query(
          `INSERT INTO document_chunks (document_id, chunk_index, content, embedding)
           VALUES ($1, $2, $3, $4::vector)`,
          [documentId, i, chunkContent, vectorVal]
        );
      } catch (vectorErr) {
        // Fallback insert without type casting if pgvector extension is pending
        await query(
          `INSERT INTO document_chunks (document_id, chunk_index, content)
           VALUES ($1, $2, $3)`,
          [documentId, i, chunkContent]
        );
      }
    }

    // 4. Generate AI Summary & MCQ Quiz questions
    const aiAnalysis = await generateSummaryAndQuiz(rawText, documentTitle);

    // 5. Update document with summary & set status ready
    await query(
      `UPDATE documents SET summary = $1, status = 'ready', updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [aiAnalysis.summary, documentId]
    );

    // 6. Store Quiz & Questions
    const quizResult = await query(
      `INSERT INTO quizzes (document_id, user_id, title, total_questions)
       VALUES ($1, $2, $3, $4)
       RETURNING id, title, total_questions`,
      [documentId, userId, `${documentTitle} Quiz`, aiAnalysis.questions.length]
    );

    const quiz = quizResult.rows[0];

    for (const q of aiAnalysis.questions) {
      await query(
        `INSERT INTO questions (quiz_id, question_text, options, correct_answer, explanation)
         VALUES ($1, $2, $3, $4, $5)`,
        [quiz.id, q.question, JSON.stringify(q.options), q.correct_answer, q.explanation || '']
      );
    }

    res.status(201).json({
      success: true,
      message: 'Study document processed successfully!',
      document: {
        id: documentId,
        title: documentTitle,
        fileName: originalname,
        fileType: mimetype,
        fileSize: size,
        wordCount,
        summary: aiAnalysis.summary,
        status: 'ready',
        createdAt: document.created_at,
      },
      quiz: {
        id: quiz.id,
        title: quiz.title,
        totalQuestions: quiz.total_questions,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getDocuments = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const result = await query(
      `SELECT d.id, d.title, d.file_name, d.file_type, d.file_size, d.summary, d.status, d.created_at,
              q.id AS quiz_id, q.total_questions,
              COUNT(DISTINCT c.id) AS total_chunks
       FROM documents d
       LEFT JOIN quizzes q ON q.document_id = d.id
       LEFT JOIN document_chunks c ON c.document_id = d.id
       WHERE d.user_id = $1
       GROUP BY d.id, q.id
       ORDER BY d.created_at DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      documents: result.rows.map((row) => ({
        id: row.id,
        title: row.title,
        fileName: row.file_name,
        fileType: row.file_type,
        fileSize: row.file_size,
        summary: row.summary,
        status: row.status,
        createdAt: row.created_at,
        quizId: row.quiz_id,
        totalQuestions: row.total_questions || 0,
        totalChunks: parseInt(row.total_chunks || 0, 10),
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const getDocumentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await query(
      `SELECT d.id, d.title, d.file_name, d.file_type, d.file_size, d.raw_text, d.summary, d.status, d.created_at,
              q.id AS quiz_id, q.total_questions
       FROM documents d
       LEFT JOIN quizzes q ON q.document_id = d.id
       WHERE d.id = $1 AND d.user_id = $2`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found or access denied.',
      });
    }

    const doc = result.rows[0];

    res.status(200).json({
      success: true,
      document: {
        id: doc.id,
        title: doc.title,
        fileName: doc.file_name,
        fileType: doc.file_type,
        fileSize: doc.file_size,
        rawText: doc.raw_text,
        summary: doc.summary,
        status: doc.status,
        createdAt: doc.created_at,
        quizId: doc.quiz_id,
        totalQuestions: doc.total_questions || 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await query(
      'DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found or access denied.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Document and associated quizzes deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};
