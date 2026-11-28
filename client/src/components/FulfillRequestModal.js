import React, { useState } from 'react';
import {
  X,
  UploadCloud,
  CheckCircle,
  AlertCircle,
  Calendar,
  FileText,
} from 'lucide-react';
import UnifiedFileUpload from './UnifiedFileUpload';
import api from '../services/api';

const FulfillRequestModal = ({ request, onClose, onFulfilled }) => {
  const [title, setTitle] = useState(
    request ? `${request.subject} - ${request.topic} (Class Notes)` : ''
  );
  const [message, setMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileMeta, setFileMeta] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!request) return null;

  const classDateStr = new Date(request.classDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleFileReady = (file, meta) => {
    setSelectedFile(file);
    setFileMeta(meta);
    setError('');
  };

  const handleFileCleared = () => {
    setSelectedFile(null);
    setFileMeta(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please attach your handwritten notes photos or documents (PDF, DOCX, PPT, XLS, TXT, etc.).');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      setUploadProgress(15);

      const formData = new FormData();
      formData.append('title', title.trim() || `${request.subject} - ${request.topic} (Class Notes)`);
      formData.append('message', message.trim());
      formData.append('file', selectedFile);
      formData.append('files', selectedFile);

      const res = await api.post(`/note-requests/${request._id}/respond`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percent);
        },
      });

      setSuccessMsg('Notes successfully uploaded and shared with your section classmates!');

      setTimeout(() => {
        if (onFulfilled) {
          onFulfilled(res.data?.data);
        }
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Error fulfilling notes request:', err);
      setError(err.response?.data?.message || 'Failed to upload notes. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="modal-card"
        style={{ maxWidth: '720px', width: '94%' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
              <span className="badge badge-student">
                {request.section} &bull; Class Notes Response
              </span>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                Fulfilling request for <strong>{request.requesterName}</strong>
              </span>
            </div>
            <h3 className="modal-title" style={{ fontSize: '1.25rem', margin: 0 }}>
              Share Class Notes to Fulfill Request
            </h3>
          </div>
          <button onClick={onClose} className="btn-icon btn-secondary btn-sm" title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Request Context Pill */}
        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            fontSize: '0.85rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>{request.subject}</span>
            <span style={{ color: '#64748b', margin: '0 0.4rem' }}>&bull;</span>
            <span style={{ color: '#334155' }}><strong>Topic:</strong> {request.topic}</span>
          </div>
          <div style={{ color: '#4f46e5', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
            <Calendar size={13} /> Lecture Date: {classDateStr}
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#fee2e2',
              color: '#b91c1c',
              borderRadius: '8px',
              fontSize: '0.85rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#ecfdf5',
              color: '#047857',
              borderRadius: '8px',
              fontSize: '0.85rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <CheckCircle size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: '0.85rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Notes Title *</label>
            <input
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Computer Networks - Routing Algorithms (Class Notes)"
              required
              disabled={submitting}
            />
          </div>

          {/* Unified File Upload Area */}
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label" style={{ fontWeight: 600, marginBottom: '0.35rem', display: 'block' }}>
              Attach Notes File (Select Photos or Document) *
            </label>
            <UnifiedFileUpload
              onFileReady={handleFileReady}
              onFileCleared={handleFileCleared}
              defaultSubject={request.subject}
              defaultTitle={request.topic}
              disabled={submitting}
            />
          </div>

          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Message to Classmate (Optional)</label>
            <textarea
              className="form-textarea"
              placeholder="e.g. Here are the lecture notes covering all topics and blackboard diagrams!"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={2}
              disabled={submitting}
            />
          </div>

          {submitting && (
            <div style={{ margin: '1rem 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '3px' }}>
                <span style={{ fontWeight: 600, color: '#4f46e5' }}>Uploading notes...</span>
                <span style={{ fontWeight: 700 }}>{uploadProgress}%</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${uploadProgress}%`,
                    height: '100%',
                    backgroundColor: '#4f46e5',
                    transition: 'width 0.2s',
                  }}
                />
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              borderTop: '1px solid #e2e8f0',
              paddingTop: '0.85rem',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !selectedFile}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: selectedFile ? '#16a34a' : undefined,
                borderColor: selectedFile ? '#16a34a' : undefined,
                fontWeight: 700,
              }}
            >
              <UploadCloud size={16} />
              <span>
                {submitting
                  ? 'Uploading...'
                  : fileMeta?.isConvertedPdf
                  ? `Upload Class Notes PDF (${fileMeta.pageCount} Pages)`
                  : 'Upload Class Notes & Fulfill'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FulfillRequestModal;
