import React, { useState, useEffect } from 'react';
import { X, Download, FileText, ChevronLeft, ChevronRight, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DeleteErrorNoteModal from './DeleteErrorNoteModal';

const FilePreviewModal = ({ note, onClose, onNoteDeleted }) => {
  const { user } = useAuth();
  const token = localStorage.getItem('token') || '';

  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [textContent, setTextContent] = useState('');
  const [loadingText, setLoadingText] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // PDF Download State
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfMessage, setPdfMessage] = useState('');
  const [pdfError, setPdfError] = useState('');

  if (!note) return null;

  // Normalized files array
  const files = (note.files && note.files.length > 0)
    ? [...note.files].sort((a, b) => (a.sequenceNumber || 1) - (b.sequenceNumber || 1))
    : [
        {
          fileUrl: note.fileUrl,
          originalFileName: note.originalFileName,
          fileType: note.fileType,
          fileSize: note.fileSize,
          sequenceNumber: 1,
        },
      ];

  const currentFile = files[activeFileIndex] || files[0] || {};
  const currentExt = (currentFile.fileType || '').toLowerCase();
  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(currentExt);
  const isPdf = currentExt === 'pdf';
  const isText = ['txt', 'md', 'csv', 'json'].includes(currentExt);

  useEffect(() => {
    if (isText && currentFile.fileUrl) {
      setLoadingText(true);
      fetch(currentFile.fileUrl)
        .then((res) => res.text())
        .then((data) => {
          setTextContent(data);
          setLoadingText(false);
        })
        .catch(() => {
          setTextContent('Could not load text preview directly.');
          setLoadingText(false);
        });
    }
  }, [currentFile.fileUrl, isText]);

  // Option 1: Download Original Files
  const handleDownloadOriginal = () => {
    const url = files.length > 1
      ? `/api/notes/${note._id}/files/${activeFileIndex}/download?token=${token}`
      : `/api/notes/${note._id}/download?token=${token}`;
    window.open(url, '_blank');
  };

  // Option 2: Download as Combined PDF using pdf-lib
  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;

    try {
      setDownloadingPdf(true);
      setPdfError('');
      setPdfMessage('Preparing your PDF...');

      const response = await api.get(`/notes/${note._id}/download-pdf`, {
        responseType: 'blob',
      });

      // Filename format: Subject_Date.pdf
      const safeSubject = (note.subject || 'Class_Notes').replace(/[^a-zA-Z0-9_-]/g, '_');
      const d = new Date(note.classDate || note.createdAt || Date.now());
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      let filename = `${safeSubject}_${day}-${month}-${year}.pdf`;

      const disposition = response.headers['content-disposition'];
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = /filename="?([^"]+)"?/.exec(disposition);
        if (matches != null && matches[1]) {
          filename = matches[1];
        }
      }

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setPdfMessage('Download ready!');
      setTimeout(() => setPdfMessage(''), 2500);
    } catch (err) {
      console.error('PDF generation error:', err);
      let errorMsg = 'Failed to generate PDF. Please try again.';
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed.message) errorMsg = parsed.message;
        } catch (e) {}
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      }
      setPdfError(errorMsg);
      setTimeout(() => setPdfError(''), 6000);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="modal-card"
        style={{
          maxWidth: '900px',
          width: '95%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ paddingBottom: '0.75rem', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, overflow: 'hidden' }}>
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
                flexShrink: 0,
              }}
            >
              <FileText size={20} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <h3 className="modal-title" style={{ fontSize: '1.1rem', margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {note.title}
              </h3>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 600, color: '#334155' }}>{note.subject}</span>
                <span>&bull;</span>
                <span>File: <strong>{currentFile.originalFileName || note.originalFileName}</strong> ({currentFile.fileType || note.fileType})</span>
                <span>&bull;</span>
                <span>Section: <strong>{note.section || 'CSE'}</strong></span>
                <span>&bull;</span>
                <span>By: <strong>{note.uploaderName}</strong></span>
                <span>&bull;</span>
                <span>Date: {new Date(note.createdAt || Date.now()).toLocaleDateString()}</span>
                {files.length > 1 && <span>&bull; ({files.length} pages)</span>}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            {user?.role === 'admin' && (
              <button
                onClick={() => setShowDeleteModal(true)}
                className="btn btn-danger btn-sm"
                title="Delete PDF if it contains errors"
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Trash2 size={14} /> Delete
              </button>
            )}

            {/* Option 1: Download Original */}
            <button
              onClick={handleDownloadOriginal}
              className="btn btn-secondary btn-sm"
              title="Download original uncompressed file"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Download size={14} />
              <span>Original File</span>
            </button>

            {/* Option 2: Download as Combined PDF */}
            <button
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="btn btn-primary btn-sm"
              title="Combine all handwritten images into a single PDF"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              {downloadingPdf ? (
                <>
                  <RefreshCw size={14} className="spin" />
                  <span>{pdfMessage || 'Preparing PDF...'}</span>
                </>
              ) : (
                <>
                  <FileText size={14} />
                  <span>Download as PDF</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="btn-icon btn-secondary btn-sm"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {pdfError && (
          <div
            style={{
              padding: '0.5rem 0.85rem',
              backgroundColor: '#fee2e2',
              color: '#b91c1c',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <AlertCircle size={15} />
            <span>{pdfError}</span>
          </div>
        )}

        {/* Gallery pagination bar if multiple files */}
        {files.length > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.5rem 1rem',
              backgroundColor: '#f1f5f9',
              borderBottom: '1px solid #e2e8f0',
              fontSize: '0.8rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                onClick={() => setActiveFileIndex((prev) => Math.max(0, prev - 1))}
                disabled={activeFileIndex === 0}
                className="btn btn-secondary btn-sm"
                style={{ padding: '2px 8px' }}
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <span style={{ fontWeight: 600, color: '#334155' }}>
                Page {activeFileIndex + 1} of {files.length}
              </span>
              <button
                onClick={() => setActiveFileIndex((prev) => Math.min(files.length - 1, prev + 1))}
                disabled={activeFileIndex === files.length - 1}
                className="btn btn-secondary btn-sm"
                style={{ padding: '2px 8px' }}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>

            <span style={{ color: '#64748b', fontSize: '0.75rem' }}>
              File: <strong>{currentFile.originalFileName}</strong> ({currentFile.fileType})
            </span>
          </div>
        )}

        {/* Content Viewer */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            backgroundColor: '#0f172a',
            minHeight: '380px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          {isImage ? (
            <img
              src={currentFile.fileUrl}
              alt={currentFile.originalFileName || note.title}
              style={{
                maxWidth: '100%',
                maxHeight: '520px',
                objectFit: 'contain',
                borderRadius: '4px',
                boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
              }}
            />
          ) : isPdf ? (
            <iframe
              src={currentFile.fileUrl}
              title={note.title}
              style={{
                width: '100%',
                height: '520px',
                border: 'none',
                borderRadius: '4px',
                backgroundColor: '#ffffff',
              }}
            />
          ) : isText ? (
            loadingText ? (
              <p style={{ color: '#94a3b8' }}>Loading text preview...</p>
            ) : (
              <pre
                style={{
                  width: '100%',
                  height: '460px',
                  overflowY: 'auto',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '0.85rem',
                  lineHeight: '1.6',
                  whiteSpace: 'pre-wrap',
                  backgroundColor: '#ffffff',
                  padding: '1.25rem',
                  borderRadius: '6px',
                }}
              >
                {textContent}
              </pre>
            )
          ) : (
            <div
              style={{
                textAlign: 'center',
                padding: '2.5rem 1.5rem',
                color: '#ffffff',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                maxWidth: '480px',
                width: '100%',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(99, 102, 241, 0.2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1rem',
                }}
              >
                <FileText size={32} color="#a5b4fc" />
              </div>
              <h4 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
                {currentFile.originalFileName || note.title}
              </h4>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '0.75rem',
                  fontSize: '0.8rem',
                  color: '#94a3b8',
                  marginBottom: '1.25rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ backgroundColor: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: '4px' }}>
                  Type: {currentFile.fileType || note.fileType}
                </span>
                <span>&bull;</span>
                <span>{( (currentFile.fileSize || note.fileSize || 0) / (1024 * 1024) ).toFixed(2)} MB</span>
                <span>&bull;</span>
                <span>Uploaded: {new Date(note.createdAt || Date.now()).toLocaleDateString()}</span>
              </div>
              <p style={{ color: '#cbd5e1', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                Direct in-browser preview is not supported for <strong>.{currentFile.fileType}</strong> documents. You can download the original file to view it in your application.
              </p>
              <button
                onClick={handleDownloadOriginal}
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.65rem 1.4rem', fontWeight: 700 }}
              >
                <Download size={16} /> Download Original Document
              </button>
            </div>
          )}
        </div>
      </div>

      {showDeleteModal && (
        <DeleteErrorNoteModal
          note={note}
          onClose={() => setShowDeleteModal(false)}
          onDeleted={(deletedId) => {
            setShowDeleteModal(false);
            if (onNoteDeleted) onNoteDeleted(deletedId);
            onClose();
          }}
        />
      )}
    </div>
  );
};

export default FilePreviewModal;
