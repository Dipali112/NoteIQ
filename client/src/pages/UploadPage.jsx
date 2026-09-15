import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { Upload, FileText, CheckCircle2, AlertCircle, Loader2, Sparkles, ArrowRight } from 'lucide-react';

export const UploadPage = () => {
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [step, setStep] = useState(0); // 0: Idle, 1: Uploading & Extracting, 2: Vector Embeddings & AI Quiz
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.pdf') && !selectedFile.name.endsWith('.txt')) {
        setError('Unsupported file type. Please upload a PDF (.pdf) or Text (.txt) file.');
        setFile(null);
        return;
      }

      if (selectedFile.size > 10 * 1024 * 1024) {
        setError('File size exceeds 10MB limit. Please upload a smaller document.');
        setFile(null);
        return;
      }

      setError('');
      setFile(selectedFile);
      if (!title) {
        // Auto populate title from filename
        setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a PDF or TXT file to upload.');
      return;
    }

    setUploading(true);
    setError('');
    setStep(1);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim() || file.name);

    try {
      // Simulate step transition for smooth UI UX
      const timer = setTimeout(() => setStep(2), 1500);

      const response = await api.post('/documents/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      clearTimeout(timer);

      if (response.data.success) {
        const { document, quiz } = response.data;
        // Redirect to newly created document summary view
        navigate(`/documents/${document.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload and process document.');
    } finally {
      setUploading(false);
      setStep(0);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pt-4 pb-16 space-y-8">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto mb-3">
          <Upload className="w-6 h-6" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900">Upload Study Notes</h1>
        <p className="text-slate-500 text-sm max-w-md mx-auto">
          Upload PDF or TXT files to instantly generate AI summaries, 5-question quizzes, and enable RAG chat.
        </p>
      </div>

      {error && (
        <div className="flex items-start space-x-2 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        {/* Title Input */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Document Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Chapter 4 - Organic Chemistry Notes"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm"
          />
        </div>

        {/* Drag & Drop File Upload Area */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Attach Study File (.pdf or .txt)</label>
          <div className="relative border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl p-8 text-center bg-slate-50/50 hover:bg-slate-50 transition-all cursor-pointer">
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={handleFileChange}
              disabled={uploading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-full bg-white text-brand-600 shadow-sm flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  {file ? file.name : 'Click or drag file here to upload'}
                </p>
                <p className="text-xs text-slate-400 mt-1">Supports PDF & TXT up to 10MB</p>
              </div>
              {file && (
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />
                  <span>Ready for processing ({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Processing Progress Indicator */}
        {uploading && (
          <div className="p-4 rounded-xl bg-brand-50/80 border border-brand-200/80 space-y-3 text-brand-900 text-xs font-medium">
            <div className="flex items-center space-x-2 text-brand-700 font-bold">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Processing Study Material...</span>
            </div>

            <div className="space-y-1.5 pl-6">
              <p className={step >= 1 ? 'text-brand-800 font-semibold' : 'text-slate-400'}>
                ✓ Extracting text content from document
              </p>
              <p className={step >= 2 ? 'text-brand-800 font-semibold animate-pulse' : 'text-slate-400'}>
                • Generating pgvector embeddings & AI Quiz JSON
              </p>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={uploading || !file}
          className="w-full flex items-center justify-center space-x-2 text-base font-semibold text-white bg-brand-600 hover:bg-brand-700 py-3.5 rounded-xl shadow-md shadow-brand-500/20 transition-all disabled:opacity-50"
        >
          {uploading ? (
            <span>Analyzing Document with AI...</span>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              <span>Upload & Generate AI Summary</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
