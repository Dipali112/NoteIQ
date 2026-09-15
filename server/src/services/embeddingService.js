import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { config } from '../config/env.js';

export const CHUNK_SIZE = 600;
export const CHUNK_OVERLAP = 120;
export const VECTOR_DIMENSION = 768;

export const chunkText = (text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) => {
  if (!text || typeof text !== 'string') return [];

  const cleanText = text.replace(/\r\n/g, '\n').trim();
  if (cleanText.length <= chunkSize) {
    return [cleanText];
  }

  const chunks = [];
  let startIndex = 0;

  while (startIndex < cleanText.length) {
    let endIndex = startIndex + chunkSize;

    if (endIndex < cleanText.length) {
      const lastParagraph = cleanText.lastIndexOf('\n\n', endIndex);
      const lastSentence = cleanText.lastIndexOf('. ', endIndex);
      const lastSpace = cleanText.lastIndexOf(' ', endIndex);

      if (lastParagraph > startIndex + chunkSize / 2) {
        endIndex = lastParagraph + 2;
      } else if (lastSentence > startIndex + chunkSize / 2) {
        endIndex = lastSentence + 2;
      } else if (lastSpace > startIndex + chunkSize / 2) {
        endIndex = lastSpace + 1;
      }
    } else {
      endIndex = cleanText.length;
    }

    const chunk = cleanText.substring(startIndex, endIndex).trim();
    if (chunk.length > 20) {
      chunks.push(chunk);
    }

    startIndex = endIndex - overlap;
    if (startIndex >= cleanText.length || endIndex === cleanText.length) {
      break;
    }
  }

  return chunks;
};

const generateDeterministicVector = (text, dim = VECTOR_DIMENSION) => {
  const vector = new Array(dim).fill(0);
  const words = text.toLowerCase().replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(Boolean);

  words.forEach((word) => {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      hash = (hash << 5) - hash + word.charCodeAt(i);
      hash |= 0;
    }
    const idx = Math.abs(hash) % dim;
    vector[idx] += 1;
  });

  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0)) || 1;
  return vector.map((val) => Number((val / magnitude).toFixed(6)));
};

export const generateEmbedding = async (text) => {
  const cleanInput = text.substring(0, 4000);

  if (config.geminiApiKey) {
    try {
      const genAI = new GoogleGenerativeAI(config.geminiApiKey);
      const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
      const result = await model.embedContent(cleanInput);

      if (result.embedding?.values && result.embedding.values.length > 0) {
        return result.embedding.values;
      }
    } catch (err) {
      console.warn('⚠️ Gemini Embedding error, trying fallback:', err.message);
    }
  }

  if (config.openaiApiKey) {
    try {
      const openai = new OpenAI({ apiKey: config.openaiApiKey });
      const response = await openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: cleanInput,
        dimensions: VECTOR_DIMENSION,
      });

      if (response.data[0]?.embedding) {
        return response.data[0].embedding;
      }
    } catch (err) {
      console.warn('⚠️ OpenAI Embedding error, trying fallback:', err.message);
    }
  }

  return generateDeterministicVector(text, VECTOR_DIMENSION);
};

export const generateBatchEmbeddings = async (chunks) => {
  const embeddings = [];
  for (const chunk of chunks) {
    const vector = await generateEmbedding(chunk);
    embeddings.push(vector);
  }
  return embeddings;
};
