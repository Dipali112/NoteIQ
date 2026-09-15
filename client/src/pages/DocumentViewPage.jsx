import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import {
  FileText,
  BookOpen,
  HelpCircle,
  MessageSquare,
  ArrowLeft,
  Trash2,
  Calendar,
  Sparkles,
  FileCode,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export const DocumentViewPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRawText, setShowRawText] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const res = await api.get(`/documents/${id}`);
        if (res.data.success) {
          setDocument(res.data.document);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load document details.');
      } finally {
        setLoading(false);
      }
    };

    fetchDocument();
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this document?')) return;

    try {
      await api.delete(`/documents/${id}`);
      navigate('/dashboard');
    } catch (err) {
      alert('Failed to delete document.');
    }
  };

  if (loading) {
    return <LoadingSpinner text="Fetching document summary and study notes..." />;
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
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          to="/dashboard"
          className="inline-flex items-center space-x-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        <button
          onClick={handleDelete}
          className="inline-flex items-center space-x-1.5 text-sm font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete Document</span>
        </button>
      </div>

      {/* Header Info Card */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-2 text-xs font-semibold px-2.5 py-1 rounded-md bg-brand-50 text-brand-700 border border-brand-200">
              <FileText className="w-3.5 h-3.5 text-brand-600" />
              <span>{document.fileType === 'application/pdf' ? 'PDF Study File' : 'Text File'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{document.title}</h1>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex items-center space-x-3">
            {document.quizId && (
              <Link
                to={`/quizzes/${document.quizId}`}
                className="inline-flex items-center space-x-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 px-4 py-2.5 rounded-xl shadow-md transition-all"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Take Quiz</span>
              </Link>
            )}

            <Link
              to={`/documents/${document.id}/chat`}
              className="inline-flex items-center space-x-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 rounded-xl shadow-md transition-all"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Ask Notes (RAG)</span>
            </Link>
          </div>
        </div>

        <div className="flex items-center space-x-4 text-xs text-slate-400 pt-2 border-t border-slate-100">
          <div className="flex items-center space-x-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Uploaded {new Date(document.createdAt).toLocaleDateString()}</span>
          </div>
          <span>•</span>
          <span>{(document.fileSize / 1024).toFixed(1)} KB</span>
        </div>
      </div>

      {/* AI Summary Section */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center space-x-2 text-slate-900 pb-2 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold">AI Study Summary</h2>
        </div>

        <div className="prose prose-slate max-w-none text-slate-700 leading-relaxed space-y-4 text-sm sm:text-base whitespace-pre-wrap">
          {document.summary || 'Summary is being processed...'}
        </div>
      </div>

      {/* Raw Extracted Text Drawer Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          onClick={() => setShowRawText(!showRawText)}
          className="w-full p-5 flex items-center justify-between text-left text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <FileCode className="w-4 h-4 text-brand-600" />
            <span>View Raw Extracted Study Text</span>
          </div>
          {showRawText ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showRawText && (
          <div className="p-6 bg-slate-900 text-slate-200 text-xs font-mono max-h-96 overflow-y-auto custom-scrollbar whitespace-pre-wrap border-t border-slate-800">
            {document.rawText}
          </div>
        )}
      </div>
    </div>
  );
};
