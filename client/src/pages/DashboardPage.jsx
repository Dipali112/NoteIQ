import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import {
  FileText,
  HelpCircle,
  BarChart3,
  Award,
  Upload,
  BookOpen,
  MessageSquare,
  Sparkles,
  Trash2,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentAttempts, setRecentAttempts] = useState([]);
  const [scoreTrends, setScoreTrends] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    try {
      const [dashRes, docsRes] = await Promise.all([
        api.get('/dashboard'),
        api.get('/documents'),
      ]);

      if (dashRes.data.success) {
        setStats(dashRes.data.stats);
        setRecentAttempts(dashRes.data.recentAttempts || []);
        setScoreTrends(dashRes.data.scoreTrends || []);
      }

      if (docsRes.data.success) {
        setDocuments(docsRes.data.documents || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document? Associated quizzes and attempts will also be removed.')) {
      return;
    }

    setDeletingId(docId);
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments(documents.filter((d) => d.id !== docId));
      fetchDashboardData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete document.');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading student performance metrics..." />;
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-brand-600 to-indigo-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 bg-white/10 text-white text-xs font-semibold px-3 py-1 rounded-full border border-white/20">
            <Sparkles className="w-3.5 h-3.5 text-brand-200" />
            <span>Student Command Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.fullName || 'Student'}! 👋
          </h1>
          <p className="text-brand-100 text-sm max-w-xl">
            Upload notes, review AI-generated summaries, take quizzes, and chat with your note context using RAG.
          </p>
        </div>

        <Link
          to="/upload"
          className="inline-flex items-center justify-center space-x-2 bg-white text-brand-700 hover:bg-slate-100 px-5 py-3 rounded-xl font-semibold text-sm shadow-md transition-all hover:scale-[1.02]"
        >
          <Upload className="w-4 h-4 text-brand-600" />
          <span>Upload New Notes</span>
        </Link>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Uploaded Notes</p>
            <p className="text-2xl font-bold text-slate-900">{stats?.totalDocuments || 0}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Available Quizzes</p>
            <p className="text-2xl font-bold text-slate-900">{stats?.totalQuizzes || 0}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Attempts</p>
            <p className="text-2xl font-bold text-slate-900">{stats?.totalAttempts || 0}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Average Score</p>
            <p className="text-2xl font-bold text-slate-900">{stats?.averageScore || 0}%</p>
          </div>
        </div>
      </div>

      {/* Score Trend Recharts Graph */}
      {scoreTrends.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <TrendingUp className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-bold text-slate-900">Quiz Performance Trends</h2>
            </div>
            <span className="text-xs font-medium text-slate-400">Chronological Score History</span>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scoreTrends} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="scoreColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} tickLine={false} unit="%" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900 text-white p-3 rounded-lg text-xs space-y-1 shadow-lg border border-slate-700">
                          <p className="font-bold">{data.quizTitle}</p>
                          <p className="text-brand-300">
                            Score: {data.score}/{data.total} ({data.percentage}%)
                          </p>
                          <p className="text-slate-400 text-[10px]">{data.date}</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="percentage"
                  stroke="#4f46e5"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#scoreColor)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Uploaded Documents Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Your Study Documents</h2>
          <Link to="/upload" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            + Add Document
          </Link>
        </div>

        {documents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-4">
            <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
              <BookOpen className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">No study documents uploaded yet</h3>
              <p className="text-sm text-slate-500 max-w-sm mx-auto mt-1">
                Upload your lecture notes in PDF or TXT format to generate summaries, MCQs, and access RAG chat.
              </p>
            </div>
            <Link
              to="/upload"
              className="inline-flex items-center space-x-2 bg-brand-600 hover:bg-brand-700 text-white px-5 py-2.5 rounded-xl font-semibold text-sm shadow-md transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Your First Document</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-6 flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                      {doc.fileName.endsWith('.pdf') ? 'PDF Document' : 'TXT Document'}
                    </span>

                    <button
                      onClick={() => handleDeleteDocument(doc.id)}
                      disabled={deletingId === doc.id}
                      title="Delete document"
                      className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                    {doc.title}
                  </h3>

                  <p className="text-xs text-slate-500 line-clamp-2">
                    {doc.summary || 'Summary generated and ready for study review.'}
                  </p>
                </div>

                {/* 3 Core Actions required by spec */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-1 text-center">
                  <Link
                    to={`/documents/${doc.id}`}
                    className="flex flex-col items-center justify-center p-2 rounded-lg text-slate-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
                    title="View Summary"
                  >
                    <BookOpen className="w-4 h-4 mb-1 text-brand-600" />
                    <span className="text-[11px] font-semibold">Summary</span>
                  </Link>

                  <Link
                    to={doc.quizId ? `/quizzes/${doc.quizId}` : `/documents/${doc.id}`}
                    className="flex flex-col items-center justify-center p-2 rounded-lg text-slate-700 hover:bg-violet-50 hover:text-violet-700 transition-colors"
                    title="Take Quiz"
                  >
                    <HelpCircle className="w-4 h-4 mb-1 text-violet-600" />
                    <span className="text-[11px] font-semibold">Take Quiz</span>
                  </Link>

                  <Link
                    to={`/documents/${doc.id}/chat`}
                    className="flex flex-col items-center justify-center p-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                    title="Ask About Notes (RAG)"
                  >
                    <MessageSquare className="w-4 h-4 mb-1 text-emerald-600" />
                    <span className="text-[11px] font-semibold">Ask RAG</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Attempts */}
      {recentAttempts.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Recent Quiz Attempts</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Document / Quiz</th>
                  <th className="py-3 px-4 font-semibold">Score</th>
                  <th className="py-3 px-4 font-semibold">Percentage</th>
                  <th className="py-3 px-4 font-semibold">Feedback</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {recentAttempts.map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-900">{attempt.documentTitle}</td>
                    <td className="py-3.5 px-4">
                      {attempt.score} / {attempt.totalQuestions}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          attempt.percentage >= 80
                            ? 'bg-emerald-100 text-emerald-800'
                            : attempt.percentage >= 60
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {attempt.percentage}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 max-w-xs truncate">
                      {attempt.feedback}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">
                      {new Date(attempt.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
