import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, FileText, Brain, HelpCircle, BarChart3, ArrowRight, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';

export const LandingPage = () => {
  return (
    <div className="space-y-20 pb-12">
      {/* Hero Section */}
      <section className="relative pt-12 pb-16 text-center max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-brand-600" />
          <span>Next-Gen AI Study Assistant</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-none sm:leading-none">
          Turn Raw Study Notes into <br />
          <span className="bg-gradient-to-r from-brand-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent">
            Instant Summaries, MCQs & RAG Chat
          </span>
        </h1>

        <p className="text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto font-normal">
          Upload PDF or TXT files. NoteIQ extracts content, builds instant interactive quizzes, tracks your study performance, and answers questions strictly grounded in your notes.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link
            to="/signup"
            className="w-full sm:w-auto flex items-center justify-center space-x-2 text-base font-semibold text-white bg-brand-600 hover:bg-brand-700 px-7 py-3.5 rounded-xl shadow-lg shadow-brand-500/25 transition-all hover:scale-[1.02]"
          >
            <span>Start Studying Free</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            to="/login"
            className="w-full sm:w-auto flex items-center justify-center space-x-2 text-base font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 px-7 py-3.5 rounded-xl shadow-sm transition-all"
          >
            <span>Sign In to Dashboard</span>
          </Link>
        </div>

        {/* Feature Badges */}
        <div className="pt-8 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm font-medium text-slate-500">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>PDF & TXT Parsing</span>
          </div>
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>PostgreSQL + pgvector RAG</span>
          </div>
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>Zero Hallucination Chat</span>
          </div>
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow space-y-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">1. Upload Study Notes</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Upload lecture PDFs, textbooks, or TXT documents. NoteIQ automatically cleans, extracts, and chunks text for AI analysis.
          </p>
        </div>

        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow space-y-4">
          <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <Brain className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">2. AI Summary & Quizzes</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Generate clear academic summaries and 5-question multiple choice quizzes based strictly on your document content.
          </p>
        </div>

        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow space-y-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <HelpCircle className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">3. Grounded RAG Chat</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Ask any question about your notes. Powered by pgvector similarity search, receive grounded answers with exact chunk citations.
          </p>
        </div>
      </section>

      {/* Core Workflow Section */}
      <section className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-8 sm:p-12 shadow-2xl space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl font-extrabold">How NoteIQ RAG Architecture Works</h2>
          <p className="text-slate-300 text-sm">
            Retrieval-Augmented Generation ensures your AI tutor never makes things up.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-slate-200 text-xs sm:text-sm">
          <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 space-y-2">
            <span className="text-brand-400 font-bold">Step 01</span>
            <h4 className="font-semibold text-white">Text Extraction</h4>
            <p className="text-slate-300">Parse PDF/TXT into raw text, validating file size and format.</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 space-y-2">
            <span className="text-brand-400 font-bold">Step 02</span>
            <h4 className="font-semibold text-white">Chunking & Embeddings</h4>
            <p className="text-slate-300">Split into 600-char chunks and compute vector embeddings.</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 space-y-2">
            <span className="text-brand-400 font-bold">Step 03</span>
            <h4 className="font-semibold text-white">pgvector Store</h4>
            <p className="text-slate-300">Store vectors in PostgreSQL and run similarity searches using cosine distance.</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 space-y-2">
            <span className="text-brand-400 font-bold">Step 04</span>
            <h4 className="font-semibold text-white">Grounded Answer</h4>
            <p className="text-slate-300">Send top matching chunks to LLM to produce verified answers with source citations.</p>
          </div>
        </div>
      </section>

      {/* CTA Bottom Banner */}
      <section className="text-center space-y-6 pt-4">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Ready to boost your exam scores?</h2>
        <Link
          to="/signup"
          className="inline-flex items-center space-x-2 text-base font-semibold text-white bg-brand-600 hover:bg-brand-700 px-8 py-3.5 rounded-xl shadow-lg transition-all"
        >
          <span>Create Free Account</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
      </section>
    </div>
  );
};
