import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import pgvector from 'pgvector/pg';
import { query } from '../config/db.js';
import { config } from '../config/env.js';
import { generateEmbedding } from './embeddingService.js';

export const retrieveRelevantChunks = async (documentId, questionText, limit = 4) => {
  const questionVector = await generateEmbedding(questionText);
  const vectorString = pgvector.toSql(questionVector);

  let chunks = [];

  try {
    const result = await query(
      `SELECT id, chunk_index, content, 
              (1 - (embedding <=> $1::vector)) AS similarity
       FROM document_chunks
       WHERE document_id = $2
       ORDER BY embedding <=> $1::vector ASC
       LIMIT $3`,
      [vectorString, documentId, limit]
    );

    chunks = result.rows;
  } catch (err) {
    console.warn('⚠️ Vector distance query failed, falling back to text match:', err.message);

    const keywords = questionText.split(' ').filter((w) => w.length > 3).slice(0, 3);
    const likePattern = `%${keywords.join('%')}%`;

    const fallbackResult = await query(
      `SELECT id, chunk_index, content, 0.75 AS similarity
       FROM document_chunks
       WHERE document_id = $1 AND (content ILIKE $2 OR content ILIKE $3)
       LIMIT $4`,
      [documentId, `%${keywords[0] || ''}%`, likePattern, limit]
    );

    if (fallbackResult.rows.length > 0) {
      chunks = fallbackResult.rows;
    } else {
      const firstChunks = await query(
        `SELECT id, chunk_index, content, 0.50 AS similarity
         FROM document_chunks
         WHERE document_id = $1
         ORDER BY chunk_index ASC
         LIMIT $2`,
        [documentId, limit]
      );
      chunks = firstChunks.rows;
    }
  }

  return chunks;
};

export const answerQuestionWithRAG = async (documentId, documentTitle, questionText) => {
  const chunks = await retrieveRelevantChunks(documentId, questionText, 4);

  if (!chunks || chunks.length === 0) {
    return {
      answer: "No relevant note content found for this document.",
      citations: [],
    };
  }

  const contextText = chunks
    .map((c) => `[Source Chunk ${c.chunk_index + 1}]:\n${c.content}`)
    .join('\n\n');

  const prompt = `You are NoteIQ, an expert academic AI study assistant. Answer the user's question using ONLY the provided note excerpts below.

DOCUMENT TITLE: "${documentTitle}"

RETRIEVED NOTE EXCERPTS:
${contextText}

USER QUESTION:
"${questionText}"

CRITICAL INSTRUCTIONS & GROUNDING RULES:
1. Answer strictly based on the retrieved note excerpts above.
2. DO NOT hallucinate, infer outside facts, or bring in external knowledge not stated in the notes.
3. If the answer cannot be found in or directly supported by the retrieved excerpts, you MUST explicitly state: "This topic is not mentioned in your uploaded study notes."
4. When stating facts, cite the source chunk number in brackets, e.g. [Chunk 1].
5. Keep your answer clear, accurate, concise, and student-friendly.`;

  let answer = '';

  if (config.geminiApiKey) {
    try {
      const genAI = new GoogleGenerativeAI(config.geminiApiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const result = await model.generateContent(prompt);
      answer = result.response.text()?.trim();
    } catch (err) {
      console.warn('⚠️ Gemini RAG error:', err.message);
    }
  }

  if (!answer && config.openaiApiKey) {
    try {
      const openai = new OpenAI({ apiKey: config.openaiApiKey });
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      });

      answer = completion.choices[0]?.message?.content?.trim();
    } catch (err) {
      console.warn('⚠️ OpenAI RAG error:', err.message);
    }
  }

  if (!answer) {
    const questionLower = questionText.toLowerCase();
    const matchingChunk = chunks.find((c) =>
      questionLower.split(' ').some((word) => word.length > 3 && c.content.toLowerCase().includes(word))
    );

    if (matchingChunk) {
      answer = `Based on your notes [Chunk ${matchingChunk.chunk_index + 1}]:\n\n"${matchingChunk.content}"`;
    } else {
      answer = `This topic is not mentioned in your uploaded study notes.`;
    }
  }

  const citations = chunks.map((c) => ({
    chunk_index: c.chunk_index + 1,
    content: c.content.substring(0, 250) + (c.content.length > 250 ? '...' : ''),
    similarity: c.similarity ? Number(c.similarity).toFixed(2) : null,
  }));

  return { answer, citations };
};
