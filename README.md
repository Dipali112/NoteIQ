# NoteIQ — AI Study & Notes Assistant

[![Stack](https://img.shields.io/badge/Stack-React%20%7C%20Node.js%20%7C%20Express%20%7C%20PostgreSQL%20%7C%20pgvector-blue.svg)](#architecture-overview)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**NoteIQ** is a full-stack, production-quality AI-powered study assistant designed to empower students by converting raw study materials (PDF/TXT) into structured summaries, interactive 5-question MCQ quizzes, performance tracking analytics, and document-scoped RAG (Retrieval-Augmented Generation) chat.

---

## Table of Contents

- [Core Features](#core-features)
- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [RAG (Retrieval-Augmented Generation) Pipeline](#rag-retrieval-augmented-generation-pipeline)
- [Database Schema](#database-schema)
- [REST API Specifications](#rest-api-specifications)
- [Local Setup & Installation](#local-setup--installation)
- [Running via Docker Compose](#running-via-docker-compose)
- [Deployment Guide](#deployment-guide)

---

## Core Features

1. **Secure JWT Authentication**: User signup, login, password hashing with `bcryptjs`, protected routes, input validation, and user-isolated document scoping.
2. **Document Ingestion & Text Extraction**: Accepts `.pdf` and `.txt` files up to 10MB. Automatically parses raw text, cleans formatting, and handles empty/corrupted files gracefully.
3. **AI Summary & MCQ Quiz Generation**: Generates academic summaries and 5-question multiple choice quizzes based **ONLY** on the uploaded note content. Validates AI JSON output server-side before persisting to PostgreSQL.
4. **Interactive Quiz System**: Complete quiz player with progress bars, radio selection, and **server-side score evaluation**. Stores attempt history, computes percentages, and delivers customized score range feedback.
5. **Analytics Dashboard**: Overview of uploaded documents, available quizzes, total attempts, average score, recent attempt logs, and interactive score trend graphs built with `Recharts`.
6. **PostgreSQL + pgvector RAG Chat**: Scope-locked chat interface allowing students to ask questions about their notes. Uses vector similarity search (`<=>` cosine distance) to retrieve matching note chunks and return grounded answers with exact **source chunk citations**.

---

## Tech Stack

- **Frontend**: React 18, React Router v6, Recharts, Lucide Icons, Tailwind CSS, Vite.
- **Backend**: Node.js, Express.js (ES Modules), `pg` (PostgreSQL client), `pgvector`, `jsonwebtoken`, `bcryptjs`, `multer`, `pdf-parse`, `express-rate-limit`.
- **Database**: PostgreSQL 16 with `pgvector` extension.
- **AI / Embeddings**: Google Gemini (`@google/genai` model `gemini-2.5-flash`, `text-embedding-004`) or OpenAI (`gpt-4o-mini`, `text-embedding-3-small`).

---

## Architecture Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                      React 18 Frontend                      │
│      (Vite + React Router v6 + Recharts + Tailwind CSS)     │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / REST API
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                      Express Backend                        │
│   (Auth, Document Upload, Quiz Scoring, Rate Limiting)      │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
      Relational & Vector              LLM & Embeddings API
               │ (pgvector)                   │ (Gemini / OpenAI)
               ▼                              ▼
┌──────────────────────────────┐  ┌──────────────────────────┐
│      PostgreSQL 16 DB        │  │   Gemini / OpenAI API    │
│   (users, docs, chunks,      │  │ (Embeddings & Completion)│
│   quizzes, attempts)         │  │                          │
└──────────────────────────────┘  └──────────────────────────┘
```

---

## RAG (Retrieval-Augmented Generation) Pipeline

```text
Document Upload
   │
   ├──> 1. Text Extraction (pdf-parse / text buffer)
   ├──> 2. Smart Chunking (600 characters with 120 character overlap)
   ├──> 3. Vector Embeddings Generation (768-dim embeddings)
   └──> 4. Vector Storage in PostgreSQL (pgvector column)

User Question (Scoped to Document)
   │
   ├──> 1. Generate Question Embedding Vector
   ├──> 2. pgvector Cosine Distance Search: ORDER BY embedding <=> question_vector LIMIT 4
   ├──> 3. Retrieve Top Matching Context Chunks
   ├──> 4. Construct Grounded Prompt for LLM
   └──> 5. Generate Grounded Answer + Return Source Chunk Citations
```

### Grounding Rules Enforced:
- The AI answers **ONLY** using retrieved note context.
- If an answer is unsupported by the notes, the system explicitly responds: *"This topic is not mentioned in your uploaded study notes."*
- Every factual response includes citation markers `[Chunk X]` linked to the retrieved context snippet.

---

## Database Schema

```sql
-- Enable Vector Extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Users Table
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Documents Table
CREATE TABLE documents (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_type VARCHAR(50) NOT NULL,
  file_size INT NOT NULL,
  raw_text TEXT NOT NULL,
  summary TEXT,
  status VARCHAR(50) DEFAULT 'ready',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Document Chunks Table (RAG Vector Store)
CREATE TABLE document_chunks (
  id SERIAL PRIMARY KEY,
  document_id INT REFERENCES documents(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Quizzes Table
CREATE TABLE quizzes (
  id SERIAL PRIMARY KEY,
  document_id INT REFERENCES documents(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  total_questions INT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Questions Table
CREATE TABLE questions (
  id SERIAL PRIMARY KEY,
  quiz_id INT REFERENCES quizzes(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_answer TEXT NOT NULL,
  explanation TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Attempts Table
CREATE TABLE attempts (
  id SERIAL PRIMARY KEY,
  quiz_id INT REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  score INT NOT NULL,
  total_questions INT NOT NULL,
  percentage NUMERIC(5,2) NOT NULL,
  answers JSONB NOT NULL,
  feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

## REST API Specifications

### Authentication Routes (`/api/auth`)
- `POST /api/auth/signup` - Body: `{ email, password, fullName }` -> Returns `{ token, user }`
- `POST /api/auth/login` - Body: `{ email, password }` -> Returns `{ token, user }`
- `GET /api/auth/me` - Header: `Authorization: Bearer <token>` -> Returns `{ user }`

### Document Routes (`/api/documents`)
- `POST /api/documents/upload` - Multipart Form (`file`: PDF/TXT, `title`): Uploads document, extracts text, generates vector embeddings and AI quiz.
- `GET /api/documents` - Returns list of user's uploaded documents.
- `GET /api/documents/:id` - Returns single document summary and details.
- `DELETE /api/documents/:id` - Deletes document and associated quizzes/chunks.
- `POST /api/documents/:id/chat` - Body: `{ question }` -> Returns RAG answer and chunk citations.

### Quiz Routes (`/api/quizzes`)
- `GET /api/quizzes/:id` - Returns quiz questions and options.
- `POST /api/quizzes/:id/attempt` - Body: `{ userAnswers: { [questionId]: "Option Text" } }` -> Evaluates score on backend and returns results.

### Dashboard & History Routes
- `GET /api/dashboard` - Returns student stats, recent attempts, score trends data for Recharts.
- `GET /api/attempts` - Returns user's attempt history.

---

## Local Setup & Installation

### Prerequisites
- Node.js v18+ and npm
- PostgreSQL 16 with `pgvector` extension OR Docker

### Step 1: Clone and Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your `GEMINI_API_KEY` (or `OPENAI_API_KEY`) and database details.

### Step 2: Install Dependencies
Backend:
```bash
cd server
npm install
```

Frontend:
```bash
cd client
npm install
```

### Step 3: Run Database Migration
```bash
cd server
npm run migrate
```

### Step 4: Start Services
Terminal 1 (Backend Server):
```bash
cd server
npm run dev
```

Terminal 2 (Frontend Client):
```bash
cd client
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Running via Docker Compose

For a 1-command complete local environment with PostgreSQL + pgvector:

```bash
docker-compose up --build
```
This starts:
- PostgreSQL 16 with `pgvector` on port `5432`
- Express Backend on port `5000`
- React Frontend on port `5173`

---

## Deployment Guide

### 1. Database (Neon or Supabase)
1. Create a PostgreSQL project on [Neon.tech](https://neon.tech) or [Supabase](https://supabase.com).
2. Run the `database/init.sql` script in the Neon/Supabase SQL Editor to enable `pgvector` and create tables.
3. Copy the database connection URL into your backend environment variable `DATABASE_URL`.

### 2. Backend (Render / Railway)
1. Deploy the `server/` directory as a Node Web Service on [Render](https://render.com) or [Railway](https://railway.app).
2. Set Environment Variables:
   - `NODE_ENV` = `production`
   - `PORT` = `5000`
   - `DATABASE_URL` = `postgres://...`
   - `JWT_SECRET` = `<your-secure-secret>`
   - `GEMINI_API_KEY` = `<your-gemini-key>`
   - `CLIENT_URL` = `https://your-frontend.vercel.app`
3. Set Build Command: `npm install`
4. Set Start Command: `npm start`

### 3. Frontend (Vercel)
1. Connect repository to [Vercel](https://vercel.com) with root directory set to `client`.
2. Vercel auto-detects Vite project settings:
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Update `client/vercel.json` rewrite target URL to point to your live Render backend URL.
