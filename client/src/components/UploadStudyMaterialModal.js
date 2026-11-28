import React, { useState } from 'react';
import { X, UploadCloud, FileText, ShieldCheck, CheckCircle2 } from 'lucide-react';
import UnifiedFileUpload from './UnifiedFileUpload';
import SubjectAutocomplete from './SubjectAutocomplete';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getStudentSection, getStudentRoll } from '../utils/sectionHelper';

const MATERIAL_TYPES = [
  'Reference PDF',
  'Subject-related PPT',
  'Important Questions',
  'Previous Question Papers',
  'Lab Materials',
  'Additional Learning Resources',
  'Other Subject Documents',
];

const UploadStudyMaterialModal = ({
  initialSubject = '',
  availableSubjects = [],
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();

  const [subject, setSubject] = useState(
    initialSubject || availableSubjects[0] || ''
  );
  const [title, setTitle] = useState('');
  const [materialType, setMaterialType] = useState('Reference PDF');
  const [description, setDescription] = useState('');
  const [semester, setSemester] = useState(user?.semester || 'Semester 5');
  const [file, setFile] = useState(null);
  const [fileMeta, setFileMeta] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const isFaculty =
    user?.role === 'teacher' || user?.role === 'faculty' || user?.role === 'admin';
  const studentSec = getStudentSection(user) || 'CSE';
  const studentRoll = getStudentRoll(user);
  const todayStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handleFileReady = (readyFile, meta) => {
    setFile(readyFile);
    setFileMeta(meta);
    setError('');
  };

  const handleFileCleared = () => {
    setFile(null);
    setFileMeta(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a material title.');
      return;
    }
    if (!subject.trim()) {
      setError('Please select or specify a subject.');
      return;
    }
    if (!file) {
      setError('Please attach at least one study material document (PDF, DOCX, PPT, XLS, TXT, or Photos).');
      return;
    }

    try {
      setUploading(true);
      setError('');

      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('subject', subject.trim());
      formData.append('topic', materialType);
      formData.append('description', description.trim());
      formData.append('materialType', materialType);
      formData.append('semester', semester);
      formData.append('department', 'CSE');
      formData.append('targetSection', isFaculty ? 'All CSE Sections' : studentSec);
      formData.append('file', file);
      formData.append('files', file);

      await api.post('/notes', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (onSuccess) {
        onSuccess(subject.trim());
      }
      onClose();
    } catch (err) {
      console.error('Study material upload error:', err);
      setError(
        err.response?.data?.message || 'Failed to upload study material. Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="modal-card"
        style={{ maxWidth: '640px', width: '92%' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="modal-header"
          style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '0.85rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#eef2ff',
                color: '#4f46e5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UploadCloud size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                Upload Study Material
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                {isFaculty ? 'Faculty / Teacher Upload' : 'Student Study Resource Contribution'} &bull; Department of CSE
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn-icon btn-secondary btn-sm"
            style={{ borderRadius: '6px' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#fee2e2',
              color: '#b91c1c',
              borderRadius: '6px',
              fontSize: '0.85rem',
              margin: '1rem 0 0.5rem 0',
            }}
          >
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ marginTop: '1rem' }}>
          {/* Subject selector */}
          <div className="form-group" style={{ marginBottom: '0.85rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>
              Subject Name *
            </label>
            <SubjectAutocomplete
              value={subject}
              onChange={(val) => setSubject(val)}
              disabled={uploading}
              placeholder="Search or enter subject name..."
            />
          </div>

          {/* Material Title */}
          <div className="form-group" style={{ marginBottom: '0.85rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>
              Material Title *
            </label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Kurose & Ross 8th Edition Reference PDF"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={uploading}
            />
          </div>

          {/* Material Type Dropdown */}
          <div className="form-group" style={{ marginBottom: '0.85rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>
              Material Type *
            </label>
            <select
              className="form-select"
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value)}
              required
              disabled={uploading}
            >
              {MATERIAL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div className="form-group" style={{ marginBottom: '0.85rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>
              Description (Optional)
            </label>
            <textarea
              className="form-input"
              rows={2}
              placeholder="Add key highlights, chapters covered, or exam relevance..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={uploading}
            />
          </div>

          {/* Unified File Upload Zone */}
          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>
              Attach Academic File * (Photos or Documents)
            </label>
            <UnifiedFileUpload
              onFileReady={handleFileReady}
              onFileCleared={handleFileCleared}
              defaultSubject={subject}
              defaultTitle={title || materialType}
              disabled={uploading}
            />
          </div>

          {/* Target Section Indicator */}
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              fontSize: '0.8rem',
              color: '#475569',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>
              Target Audience:{' '}
              <strong style={{ color: '#0f172a' }}>
                {isFaculty ? 'All CSE Sections' : studentSec}
              </strong>
            </span>
            <span style={{ color: '#94a3b8' }}>{todayStr}</span>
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
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              disabled={uploading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading || !file}
              style={{
                backgroundColor: file ? '#16a34a' : undefined,
                borderColor: file ? '#16a34a' : undefined,
                fontWeight: 700,
              }}
            >
              <UploadCloud size={16} />
              <span>
                {uploading
                  ? 'Uploading...'
                  : fileMeta?.isConvertedPdf
                  ? `Upload Material PDF (${fileMeta.pageCount} Pages)`
                  : 'Upload Study Material'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UploadStudyMaterialModal;
