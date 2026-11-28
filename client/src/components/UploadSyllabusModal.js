import React, { useState } from 'react';
import { BookOpen, X, UploadCloud, Download, AlertCircle, CheckCircle, FileText } from 'lucide-react';
import SubjectAutocomplete from './SubjectAutocomplete';
import api from '../services/api';

const UploadSyllabusModal = ({ initialSubject = '', availableSubjects = [], onClose, onSuccess }) => {
  const [subject, setSubject] = useState(initialSubject || availableSubjects[0] || '');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null); // stores duplicate error data if 409
  const [generalError, setGeneralError] = useState('');

  const token = localStorage.getItem('token') || '';

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (!selected) return;
    if (selected.size > 25 * 1024 * 1024) {
      setGeneralError('File exceeds 25MB limit. Please upload a smaller document.');
      return;
    }
    setFile(selected);
    setGeneralError('');
    setErrorInfo(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setGeneralError('Please attach the syllabus document file (PDF or DOC).');
      return;
    }

    try {
      setUploading(true);
      setGeneralError('');
      setErrorInfo(null);

      const formData = new FormData();
      formData.append('subject', subject.trim());
      formData.append('academicYear', academicYear.trim());
      formData.append('description', description.trim());
      formData.append('file', file);

      await api.post('/syllabus', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (onSuccess) {
        onSuccess(subject.trim());
      }
      onClose();
    } catch (err) {
      console.error('Syllabus upload error:', err);
      if (err.response?.status === 409 && err.response?.data?.alreadyExists) {
        // Duplicate syllabus detected!
        setErrorInfo({
          message: err.response.data.message,
          data: err.response.data.data,
        });
      } else {
        setGeneralError(err.response?.data?.message || 'Failed to upload syllabus. Please try again.');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="modal-card"
        style={{ maxWidth: '580px', width: '92%' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                backgroundColor: '#eef2ff',
                color: '#4f46e5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BookOpen size={20} />
            </div>
            <div>
              <h3 className="modal-title" style={{ fontSize: '1.15rem' }}>
                Upload Subject Syllabus
              </h3>
              <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
                CSE Department &bull; Common to all CSE 1 &ndash; CSE 4 sections (Only 1 syllabus per subject)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon btn-secondary btn-sm" title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Duplicate Error Warning Banner (Requirement 2) */}
        {errorInfo && (
          <div
            style={{
              backgroundColor: '#fff1f2',
              border: '1px solid #fecdd3',
              borderRadius: '8px',
              padding: '1rem',
              margin: '1rem 0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <AlertCircle size={20} color="#e11d48" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#9f1239', margin: 0 }}>
                  {errorInfo.message}
                </h4>
                <p style={{ fontSize: '0.8rem', color: '#881337', marginTop: '0.25rem', marginBottom: '0.75rem' }}>
                  Only one official syllabus is permitted per subject across all four CSE sections. Existing upload details:
                </p>
              </div>
            </div>

            {errorInfo.data && (
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #ffe4e6',
                  borderRadius: '6px',
                  padding: '0.75rem',
                  fontSize: '0.8rem',
                  color: '#475569',
                  lineHeight: 1.6,
                }}
              >
                <div><strong>Subject:</strong> {errorInfo.data.subject}</div>
                <div><strong>Uploaded by:</strong> {errorInfo.data.uploaderName} {errorInfo.data.rollNumber ? `(${errorInfo.data.rollNumber})` : ''}</div>
                <div><strong>Section:</strong> <span className="badge badge-student" style={{ padding: '1px 6px', fontSize: '0.72rem' }}>{errorInfo.data.section || 'CSE'}</span></div>
                <div><strong>Upload Date:</strong> {new Date(errorInfo.data.uploadedAt || errorInfo.data.createdAt).toLocaleDateString()}</div>
                {errorInfo.data.originalFileName && (
                  <div><strong>File:</strong> <code>{errorInfo.data.originalFileName}</code></div>
                )}

                <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid #fecdd3' }}>
                  <a
                    href={`/api/syllabus/${errorInfo.data.id || errorInfo.data._id}/download?token=${token}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Download size={14} /> Download Existing Syllabus
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {generalError && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: '#fee2e2',
              color: '#b91c1c',
              borderRadius: '6px',
              fontSize: '0.85rem',
              margin: '1rem 0',
            }}
          >
            {generalError}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ marginTop: errorInfo ? '0.5rem' : '1rem' }}>
          {/* Subject selection */}
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label">Subject Name *</label>
            <SubjectAutocomplete
              value={subject}
              onChange={(val) => {
                setSubject(val);
                setErrorInfo(null);
              }}
              disabled={uploading}
              placeholder="Search or enter subject name..."
            />
          </div>

          {/* Academic Year */}
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label">Academic Year</label>
            <input
              type="text"
              className="form-input"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="e.g. 2026-2027"
              required
            />
          </div>

          {/* File input */}
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label">Syllabus File Attachment (PDF / DOC) *</label>
            <input
              type="file"
              className="form-input"
              accept=".pdf,.doc,.docx"
              onChange={handleFileChange}
              required
            />
            {file && (
              <div style={{ fontSize: '0.78rem', color: '#059669', marginTop: '0.25rem' }}>
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </div>
            )}
          </div>

          {/* Optional description */}
          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <label className="form-label">Description / Units Overview (Optional)</label>
            <textarea
              className="form-textarea"
              placeholder="e.g. Complete 5-unit curriculum with prescribed textbooks, lab experiments, and evaluation scheme."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>

          {/* Actions */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              borderTop: '1px solid #e2e8f0',
              paddingTop: '1rem',
            }}
          >
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={uploading}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <UploadCloud size={16} />
              {uploading ? 'Uploading Syllabus...' : 'Upload Official Syllabus'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UploadSyllabusModal;
