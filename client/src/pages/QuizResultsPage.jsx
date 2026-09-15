import React from 'react';
import { useLocation, Link, useParams } from 'react-router-dom';
import { Trophy, CheckCircle2, XCircle, RefreshCw, BookOpen, MessageSquare, ArrowLeft, Award } from 'lucide-react';

export const QuizResultsPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const attempt = location.state?.attempt;
  const quizTitle = location.state?.quizTitle || 'Quiz Results';
  const documentId = location.state?.documentId;

  if (!attempt) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-4">
        <p className="text-slate-600">No recent attempt results found.</p>
        <Link to="/dashboard" className="text-brand-600 font-semibold hover:underline">
          &larr; Return to Dashboard
        </Link>
      </div>
    );
  }

  const { score, totalQuestions, percentage, feedback, results } = attempt;

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-16">
      <div className="flex items-center justify-between">
        <Link
          to="/dashboard"
          className="inline-flex items-center space-x-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      {/* Score Summary Card */}
      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-md text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto shadow-sm">
          <Trophy className="w-8 h-8" />
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-slate-900">{quizTitle}</h1>
          <p className="text-sm text-slate-500">Quiz Attempt Summary & Explanations</p>
        </div>

        {/* Score Pill */}
        <div className="inline-flex items-center space-x-3 px-6 py-3 rounded-full bg-slate-900 text-white shadow-inner">
          <Award className="w-6 h-6 text-amber-400" />
          <span className="text-2xl font-black">{percentage}%</span>
          <span className="text-sm font-medium text-slate-400">
            ({score} / {totalQuestions} Correct)
          </span>
        </div>

        {/* Feedback Alert */}
        <div
          className={`p-4 rounded-xl text-sm font-semibold max-w-lg mx-auto border ${
            percentage >= 80
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : percentage >= 60
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedback}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={`/quizzes/${id}`}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition-all"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retake Quiz</span>
          </Link>

          {documentId && (
            <>
              <Link
                to={`/documents/${documentId}`}
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors"
              >
                <BookOpen className="w-4 h-4 text-brand-600" />
                <span>View Summary</span>
              </Link>

              <Link
                to={`/documents/${documentId}/chat`}
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-all"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Ask Notes AI</span>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Detailed Questions Review */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Question Breakdown & Explanations</h2>

        <div className="space-y-4">
          {results?.map((res, idx) => (
            <div
              key={idx}
              className={`bg-white p-6 rounded-2xl border ${
                res.isCorrect ? 'border-emerald-200 bg-emerald-50/20' : 'border-rose-200 bg-rose-50/20'
              } shadow-sm space-y-4`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Question {idx + 1}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{res.questionText}</h3>
                </div>

                {res.isCorrect ? (
                  <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Correct (+1)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span>Incorrect</span>
                  </span>
                )}
              </div>

              {/* Your Answer vs Correct Answer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className={`p-3 rounded-xl border ${res.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                  <span className="font-bold block text-slate-500 mb-1">Your Selection:</span>
                  <span>{res.selectedAnswer || '(No option selected)'}</span>
                </div>

                {!res.isCorrect && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    <span className="font-bold block text-emerald-700 mb-1">Correct Answer:</span>
                    <span>{res.correctAnswer}</span>
                  </div>
                )}
              </div>

              {/* Explanation */}
              {res.explanation && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs leading-relaxed">
                  <span className="font-bold text-slate-800">💡 Explanation: </span>
                  {res.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
