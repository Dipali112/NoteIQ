import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { config } from '../config/env.js';

// Helper to extract JSON from markdown wrappers like ```json ... ```
const cleanAndParseJSON = (rawText) => {
  if (!rawText) return null;

  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (innerErr) {
        return null;
      }
    }
    return null;
  }
};

const validateQuizStructure = (parsed) => {
  if (!parsed || typeof parsed !== 'object') return false;
  if (typeof parsed.summary !== 'string' || !parsed.summary.trim()) return false;
  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) return false;

  for (const q of parsed.questions) {
    if (!q.question || typeof q.question !== 'string') return false;
    if (!Array.isArray(q.options) || q.options.length < 2) return false;
    if (!q.correct_answer || typeof q.correct_answer !== 'string') return false;
    
    const optionMatches = q.options.some(
      (opt) => opt.trim().toLowerCase() === q.correct_answer.trim().toLowerCase()
    );
    if (!optionMatches) {
      q.correct_answer = q.options[0];
    }
  }

  return true;
};

const generateFallbackAnalysis = (text, documentTitle) => {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 15);
  const firstParagraphs = sentences.slice(0, 5).join(' ');
  
  const summary = `NoteIQ Document Summary for "${documentTitle}":\n\nThis study document covers key concepts and principles detailed in the uploaded text. ${firstParagraphs.substring(0, 400)}...\n\nKey Focus Areas: Core concepts, definitions, and applications discussed within the material.`;

  const questions = [];
  const candidateSentences = sentences.filter(s => s.length > 30 && s.length < 150).slice(0, 5);

  candidateSentences.forEach((sent, idx) => {
    const words = sent.split(' ');
    const keyWord = words.find(w => w.length > 5) || words[0] || 'concept';
    
    questions.push({
      question: `According to the notes, what is key regarding: "${sent.substring(0, 80)}..."?`,
      options: [
        `It specifically involves ${keyWord} as described in the text.`,
        `It contradicts the core principle of ${keyWord}.`,
        `It is unrelated to the study topic.`,
        `It applies only in external non-standard conditions.`
      ],
      correct_answer: `It specifically involves ${keyWord} as described in the text.`,
      explanation: `Extracted directly from study text: "${sent.substring(0, 100)}"`
    });
  });

  if (questions.length === 0) {
    questions.push({
      question: `What is the primary subject of ${documentTitle}?`,
      options: [
        `Study materials and key notes outlined in ${documentTitle}`,
        `Unrelated academic theories`,
        `General historical timeline`,
        `Experimental software guidelines`
      ],
      correct_answer: `Study materials and key notes outlined in ${documentTitle}`,
      explanation: `The uploaded document focuses on the study notes provided.`
    });
  }

  return { summary, questions };
};

export const generateSummaryAndQuiz = async (extractedText, documentTitle = 'Document') => {
  const truncatedText = extractedText.substring(0, 15000);

  const prompt = `You are NoteIQ, an advanced AI study assistant. Analyze the following study notes and generate a comprehensive summary and 5 multiple-choice quiz questions (MCQs) based ONLY on the provided text.

DOCUMENT TITLE: "${documentTitle}"

STUDY NOTES CONTENT:
${truncatedText}

INSTRUCTIONS:
1. "summary": Provide a clear, structured, 3-4 paragraph academic summary of the notes highlighting major concepts, key terms, and main takeaways.
2. "questions": Create exactly 5 multiple choice questions. Each question must have:
   - "question": Clear question text based strictly on the provided content.
   - "options": An array of exactly 4 strings [Option 1, Option 2, Option 3, Option 4].
   - "correct_answer": A string that EXACTLY matches one of the 4 strings in "options".
   - "explanation": A 1-2 sentence explanation citing why this answer is correct based on the text.

Respond ONLY with valid JSON in this exact structure, with no markdown wrappers or extra commentary:
{
  "summary": "...",
  "questions": [
    {
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "correct_answer": "...",
      "explanation": "..."
    }
  ]
}`;

  if (config.geminiApiKey) {
    try {
      const genAI = new GoogleGenerativeAI(config.geminiApiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();

      const parsed = cleanAndParseJSON(responseText);
      if (parsed && validateQuizStructure(parsed)) {
        return parsed;
      }
    } catch (err) {
      console.warn('⚠️ Gemini AI Summary & Quiz generation warning:', err.message);
    }
  }

  if (config.openaiApiKey) {
    try {
      const openai = new OpenAI({ apiKey: config.openaiApiKey });
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      const responseText = completion.choices[0]?.message?.content;
      const parsed = cleanAndParseJSON(responseText);

      if (parsed && validateQuizStructure(parsed)) {
        return parsed;
      }
    } catch (err) {
      console.warn('⚠️ OpenAI AI Summary & Quiz generation warning:', err.message);
    }
  }

  console.log('ℹ️ Using heuristic fallback summary and quiz generator.');
  return generateFallbackAnalysis(extractedText, documentTitle);
};
