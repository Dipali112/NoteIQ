import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import {
  MessageSquare,
  Send,
  Brain,
  Sparkles,
  ArrowLeft,
  BookOpen,
  FileText,
  Bookmark,
  Info,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

export const AskNotesChatPage = () => {
  const { id } = useParams();

  const [document, setDocument] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [activeCitation, setActiveCitation] = useState(null);
  const [error, setError] = useState('');

  const chatEndRef = useRef(null);

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const res = await api.get(`/documents/${id}`);
        if (res.data.success) {
          setDocument(res.data.document);
          // Initial welcoming AI message
          setMessages([
            {
              sender: 'ai',
              text: `Hello! I am your NoteIQ RAG assistant for "${res.data.document.title}". Ask me any question, definition, or concept from your study notes, and I will answer grounded strictly in your content.`,
              citations: [],
            },
          ]);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load document.');
      } finally {
        setLoading(false);
      }
    };

    fetchDocument();
  }, [id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSendQuestion = async (e) => {
    e?.preventDefault();
    const queryText = inputQuestion.trim();
    if (!queryText || sending) return;

    // Append user question
    const newMessages = [...messages, { sender: 'user', text: queryText }];
    setMessages(newMessages);
    setInputQuestion('');
    setSending(true);

    try {
      const res = await api.post(`/documents/${id}/chat`, {
        question: queryText,
      });

      if (res.data.success) {
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: res.data.answer,
            citations: res.data.citations || [],
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Sorry, I encountered an error searching your note vectors. Please try again.',
          citations: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Connecting to pgvector RAG store..." />;
  }

  if (error || !document) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
        <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-200">
          {error || 'Document not found.'}
        </div>
        <Link to="/dashboard" className="text-brand-600 font-semibold hover:underline">
          &larr; Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 flex flex-col h-[calc(100vh-140px)]">
      {/* Top Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <Link
          to={`/documents/${document.id}`}
          className="inline-flex items-center space-x-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Summary</span>
        </Link>

        <div className="flex items-center space-x-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>PostgreSQL pgvector RAG Active</span>
        </div>
      </div>

      {/* Active Document Context Banner */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between flex-shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-900 line-clamp-1">{document.title}</h1>
            <p className="text-xs text-slate-400">Scoped strictly to uploaded notes • Grounded mode</p>
          </div>
        </div>

        {document.quizId && (
          <Link
            to={`/quizzes/${document.quizId}`}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 px-3 py-1.5 rounded-lg transition-colors"
          >
            Take Quiz &rarr;
          </Link>
        )}
      </div>

      {/* Chat Conversation Area */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
        {/* Messages List */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6 custom-scrollbar">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start space-x-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ai' && (
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                  <Brain className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-xl space-y-3 ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                {/* Text Bubble */}
                <div
                  className={`p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.sender === 'user'
                      ? 'bg-brand-600 text-white rounded-tr-none shadow-md shadow-brand-500/10'
                      : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200/80'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Source Citations Badges */}
                {msg.sender === 'ai' && msg.citations && msg.citations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center">
                      <Bookmark className="w-3 h-3 mr-1" /> Citations:
                    </span>
                    {msg.citations.map((cite, cIdx) => (
                      <button
                        key={cIdx}
                        onClick={() => setActiveCitation(cite)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold border border-brand-200 transition-colors"
                      >
                        <span>[Chunk {cite.chunk_index}]</span>
                        {cite.similarity && <span className="text-[10px] text-brand-500">({(cite.similarity * 100).toFixed(0)}%)</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center flex-shrink-0 animate-pulse">
                <Brain className="w-4 h-4" />
              </div>
              <div className="p-4 rounded-2xl bg-slate-100 text-slate-500 text-xs font-medium flex items-center space-x-2 border border-slate-200">
                <Sparkles className="w-4 h-4 animate-spin text-brand-600" />
                <span>Searching pgvector chunks & generating grounded response...</span>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Question Input Form */}
        <form onSubmit={handleSendQuestion} className="p-4 border-t border-slate-200 bg-slate-50/50 flex gap-2">
          <input
            type="text"
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            disabled={sending}
            placeholder={`Ask any question about "${document.title}"...`}
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm bg-white"
          />
          <button
            type="submit"
            disabled={sending || !inputQuestion.trim()}
            className="flex items-center justify-center px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md transition-all disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Citation Preview Modal */}
      {activeCitation && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2 text-brand-700 font-bold text-sm">
                <Bookmark className="w-4 h-4" />
                <span>Retrieved Source Context (Chunk {activeCitation.chunk_index})</span>
              </div>
              <button
                onClick={() => setActiveCitation(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 text-slate-700 text-xs font-mono leading-relaxed max-h-60 overflow-y-auto border border-slate-200">
              {activeCitation.content}
            </div>

            <div className="text-right">
              <button
                onClick={() => setActiveCitation(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800"
              >
                Close Citation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
