import React, { useState } from 'react';
import { Trash2, AlertTriangle, X, FileText, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

const DeleteErrorNoteModal = ({ note, onClose, onDeleted }) => {
  const [errorCategory, setErrorCategory] = useState(
    'Contains factual errors / inaccurate formulas'
  );
  const [customRemark, setCustomRemark] = useState('');
  const [notifyUploader, setNotifyUploader] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!note) return null;

  const handleDelete = async (e) => {
    e.preventDefault();
    setIsDeleting(true);
    setErrorMessage('');

    const finalReason = customRemark.trim()
      ? `${errorCategory} - Remark: ${customRemark.trim()}`
      : errorCategory;

    try {
      await api.delete(`/notes/${note._id}`, {
        data: {
          reason: finalReason,
          sendNotification: notifyUploader,
        },
      });

      if (onDeleted) {
        onDeleted(note._id);
      }
      onClose();
    } catch (err) {
      console.error('Failed to delete PDF note:', err);
      setErrorMessage(
        err.response?.data?.message || 'Failed to delete PDF note. Please check permissions.'
      );
      setIsDeleting(false);
    }
  };

  const fileExtension = (note.fileType || note.originalFileName?.split('.').pop() || 'PDF').toUpperCase();

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal-card"
        style={{ maxWidth: '560px', width: '92%' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ borderBottom: '1px solid #fee2e2', paddingBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Trash2 size={20} />
            </div>
            <div>
              <h3 className="modal-title" style={{ color: '#991b1b', fontSize: '1.15rem' }}>
                Delete Academic Material (Errors Found)
              </h3>
              <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
                Administrator Action: Permanently removes the PDF and purges it from the student repository.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon btn-secondary btn-sm" title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Note Target Details Card */}
        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '0.85rem 1rem',
            margin: '1rem 0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.35rem' }}>
            <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
              {note.title}
            </span>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                color: '#b91c1c',
                backgroundColor: '#fee2e2',
                padding: '2px 7px',
                borderRadius: '4px',
              }}
            >
              {fileExtension}
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#475569', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <span><strong>Subject:</strong> {note.subject}</span>
            <span><strong>Topic:</strong> {note.topic || 'N/A'}</span>
            <span><strong>Section:</strong> {note.section || note.targetSection || 'CSE'}</span>
            <span><strong>Uploader:</strong> {note.uploaderName || note.uploader?.name || 'Student'}</span>
          </div>
          {note.originalFileName && (
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem' }}>
              File: <code>{note.originalFileName}</code>
            </div>
          )}
        </div>

        {errorMessage && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: '#fee2e2',
              color: '#b91c1c',
              borderRadius: '6px',
              fontSize: '0.85rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertTriangle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleDelete}>
          {/* Error Reason Category */}
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label" style={{ fontWeight: 600, fontSize: '0.875rem' }}>
              Specific Error or Defect Identified:
            </label>
            <select
              className="form-select"
              value={errorCategory}
              onChange={(e) => setErrorCategory(e.target.value)}
              required
            >
              <option value="Contains factual errors / inaccurate formulas">
                Factual Errors / Inaccurate Equations or Formulas
              </option>
              <option value="Misleading, irrelevant, or outdated syllabus material">
                Outdated Syllabus / Irrelevant Academic Content
              </option>
              <option value="Corrupted, blurry, or unreadable PDF pages">
                Corrupted / Blank / Illegible PDF Pages
              </option>
              <option value="Plagiarized, copyrighted, or inappropriate material">
                Plagiarized or Inappropriate Material
              </option>
              <option value="Incomplete lecture notes missing essential topics">
                Incomplete Material Missing Core Theorems
              </option>
              <option value="Custom error / Academic inconsistency">
                Other Academic Inconsistency (Specify Below)
              </option>
            </select>
          </div>

          {/* Detailed Error Remarks */}
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label" style={{ fontWeight: 600, fontSize: '0.875rem' }}>
              Explanation / Remarks for Uploader (Optional):
            </label>
            <textarea
              className="form-textarea"
              placeholder="e.g. Page 4 formula for binary search tree height has calculations inverted. Please review and re-upload."
              value={customRemark}
              onChange={(e) => setCustomRemark(e.target.value)}
              rows={3}
              maxLength={400}
            />
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              This explanation will be shared with the uploader so they can rectify the issue.
            </span>
          </div>

          {/* Notify Uploader Checkbox */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1.25rem',
              backgroundColor: '#eff6ff',
              padding: '0.6rem 0.85rem',
              borderRadius: '6px',
              border: '1px solid #bfdbfe',
            }}
          >
            <input
              type="checkbox"
              id="notifyUploaderCheckbox"
              checked={notifyUploader}
              onChange={(e) => setNotifyUploader(e.target.checked)}
              style={{ cursor: 'pointer' }}
            />
            <label
              htmlFor="notifyUploaderCheckbox"
              style={{ fontSize: '0.825rem', color: '#1e40af', cursor: 'pointer', margin: 0 }}
            >
              Send formal system notification to uploader explaining the deletion reason
            </label>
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
              disabled={isDeleting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-danger"
              disabled={isDeleting}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Trash2 size={16} />
              {isDeleting ? 'Deleting PDF...' : 'Permanently Delete PDF'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DeleteErrorNoteModal;
