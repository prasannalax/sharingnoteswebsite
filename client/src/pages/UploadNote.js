import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, FileText, CheckCircle, AlertCircle, Calendar, ShieldCheck } from 'lucide-react';
import UnifiedFileUpload from '../components/UnifiedFileUpload';
import SubjectAutocomplete from '../components/SubjectAutocomplete';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const UploadNote = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isTeacher = user?.role === 'teacher' || user?.role === 'faculty' || user?.role === 'admin';

  const [formData, setFormData] = useState({
    title: '',
    subject: '',
    topic: '',
    description: '',
    department: 'CSE',
    targetSection: isTeacher ? 'All CSE Sections' : (user?.section || 'CSE 3'),
    semester: user?.semester || 'Semester 5',
    classDate: new Date().toISOString().split('T')[0],
  });

  const [file, setFile] = useState(null);
  const [fileMeta, setFileMeta] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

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
    if (!file) {
      setError('Please attach your academic file (PDF, PPT, Word, Excel, TXT, or Photos)');
      return;
    }

    try {
      setUploading(true);
      setError('');
      setUploadProgress(20);

      const data = new FormData();
      data.append('file', file);
      data.append('files', file);
      data.append('title', formData.title);
      data.append('subject', formData.subject);
      data.append('topic', formData.topic || formData.title);
      data.append('description', formData.description);
      data.append('department', 'CSE');
      data.append('targetSection', isTeacher ? formData.targetSection : (user?.section || 'CSE 3'));
      data.append('semester', formData.semester);
      data.append('classDate', formData.classDate);
      data.append('materialType', isTeacher ? 'Other Study Materials' : 'Class Notes');

      const res = await api.post('/notes', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setUploadProgress(percent);
        },
      });

      setSuccess(true);
      setTimeout(() => {
        navigate(`/notes/${res.data.data._id}`);
      }, 1500);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to upload notes. Please check all fields.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '2.5rem' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
          {isTeacher ? 'Upload Official Faculty Material' : 'Upload Academic Class Notes'}
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.925rem' }}>
          {isTeacher
            ? 'Publish official slides, handouts, or reference material targeted to specific CSE sections or all sections.'
            : `Share class notes with peers in your section (${user?.section || 'CSE 3'}).`}
        </p>
      </div>

      <div className="card">
        {error && (
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#fee2e2',
              color: '#b91c1c',
              borderRadius: '8px',
              fontSize: '0.875rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            style={{
              padding: '1rem',
              backgroundColor: '#ecfdf5',
              color: '#065f46',
              borderRadius: '8px',
              fontSize: '0.9rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <CheckCircle size={20} />
            <div>
              <strong>Uploaded successfully!</strong> Redirecting to your uploaded notes...
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Material Title *</label>
            <input
              type="text"
              name="title"
              className="form-input"
              placeholder="e.g. Chapter 4: Network Layer & Distance Vector Routing"
              value={formData.title}
              onChange={handleChange}
              required
              disabled={uploading}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
            }}
          >
            <div className="form-group">
              <label className="form-label">Subject * (Select or Type Any Subject)</label>
              <SubjectAutocomplete
                value={formData.subject}
                onChange={(selectedSubj) =>
                  setFormData((prev) => ({ ...prev, subject: selectedSubj }))
                }
                disabled={uploading}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Topic / Unit *</label>
              <input
                type="text"
                name="topic"
                className="form-input"
                placeholder="e.g. Dijkstra Algorithm & OSPF"
                value={formData.topic}
                onChange={handleChange}
                required
                disabled={uploading}
              />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
            }}
          >
            <div className="form-group">
              <label className="form-label">Semester *</label>
              <select
                name="semester"
                className="form-select"
                value={formData.semester}
                onChange={handleChange}
                disabled={uploading}
              >
                <option value="Semester 1">Semester 1</option>
                <option value="Semester 2">Semester 2</option>
                <option value="Semester 3">Semester 3</option>
                <option value="Semester 4">Semester 4</option>
                <option value="Semester 5">Semester 5</option>
                <option value="Semester 6">Semester 6</option>
                <option value="Semester 7">Semester 7</option>
                <option value="Semester 8">Semester 8</option>
              </select>
            </div>

            {/* Target Section: selectable for faculty, locked for students */}
            <div className="form-group">
              <label className="form-label">
                {isTeacher ? 'Target Section *' : 'Your Section (Locked)'}
              </label>
              {isTeacher ? (
                <select
                  name="targetSection"
                  className="form-select"
                  value={formData.targetSection}
                  onChange={handleChange}
                  required
                  disabled={uploading}
                >
                  <option value="All CSE Sections">All CSE Sections</option>
                  <option value="CSE 1">CSE 1</option>
                  <option value="CSE 2">CSE 2</option>
                  <option value="CSE 3">CSE 3</option>
                  <option value="CSE 4">CSE 4</option>
                </select>
              ) : (
                <input
                  type="text"
                  className="form-input"
                  value={user?.section || 'CSE 3'}
                  disabled
                  style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed', fontWeight: 700, color: '#4f46e5' }}
                />
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Class Lecture Date *</label>
              <input
                type="date"
                name="classDate"
                className="form-input"
                value={formData.classDate}
                onChange={handleChange}
                required
                disabled={uploading}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description & Summary (Optional)</label>
            <textarea
              name="description"
              className="form-textarea"
              rows={2}
              placeholder="Highlight key equations, formulas, slide numbers, or topics discussed..."
              value={formData.description}
              onChange={handleChange}
              disabled={uploading}
            />
          </div>

          {/* Unified File Upload Zone */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>
              Attach Notes File * (Photos or Academic Documents)
            </label>
            <UnifiedFileUpload
              onFileReady={handleFileReady}
              onFileCleared={handleFileCleared}
              defaultSubject={formData.subject}
              defaultTitle={formData.title || formData.topic}
              disabled={uploading}
            />
          </div>

          {/* Section Isolation Info Notice */}
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#eff6ff',
              borderRadius: '8px',
              border: '1px solid #bfdbfe',
              fontSize: '0.825rem',
              color: '#1e40af',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <ShieldCheck size={18} color="#2563eb" style={{ flexShrink: 0 }} />
            <span>
              {isTeacher
                ? `Faculty materials can be viewed by all students enrolled in ${formData.targetSection}.`
                : `Student notes will only be visible to classmates registered in your section (${user?.section || 'CSE 3'}).`}
            </span>
          </div>

          {uploading && (
            <div style={{ marginBottom: '1.25rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  marginBottom: '0.35rem',
                }}
              >
                <span>Uploading document...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div
                style={{
                  height: '8px',
                  backgroundColor: '#e2e8f0',
                  borderRadius: '9999px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    backgroundColor: '#4f46e5',
                    width: `${uploadProgress}%`,
                    transition: 'width 0.2s',
                  }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/notes')}
              disabled={uploading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading || !file}
              style={{
                minWidth: '150px',
                backgroundColor: file ? '#16a34a' : undefined,
                borderColor: file ? '#16a34a' : undefined,
                fontWeight: 700,
              }}
            >
              <UploadCloud size={18} />
              <span>
                {uploading
                  ? 'Uploading...'
                  : fileMeta?.isConvertedPdf
                  ? `Publish Notes PDF (${fileMeta.pageCount} Pages)`
                  : 'Publish Material'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UploadNote;
