import React from 'react';
import { X, Download, FileText, Image as ImageIcon, CheckCircle, ExternalLink } from 'lucide-react';

const OriginalFilesModal = ({ note, token, onClose }) => {
  if (!note) return null;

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

  const downloadFile = (fileItem, idx) => {
    const url = `/api/notes/${note._id}/files/${idx}/download?token=${token}`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileItem.originalFileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const downloadAll = () => {
    files.forEach((fileItem, idx) => {
      setTimeout(() => {
        downloadFile(fileItem, idx);
      }, idx * 400);
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1250 }}>
      <div
        className="modal-card"
        style={{ maxWidth: '580px', width: '92%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <div>
            <h3 className="modal-title" style={{ fontSize: '1.15rem' }}>
              Download Original Files
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              {note.title} &bull; {files.length} original {files.length === 1 ? 'file' : 'files'}
            </span>
          </div>
          <button onClick={onClose} className="btn-icon btn-secondary btn-sm" title="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ margin: '0.85rem 0' }}>
          <p style={{ fontSize: '0.825rem', color: '#475569', marginBottom: '0.75rem' }}>
            All original files are preserved with uncompressed, maximum quality in their original sequence.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '280px', overflowY: 'auto' }}>
            {files.map((fileItem, idx) => {
              const ext = (fileItem.fileType || '').toLowerCase();
              const isImg = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);

              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.85rem',
                    backgroundColor: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden' }}>
                    <span
                      style={{
                        backgroundColor: '#e0e7ff',
                        color: '#4338ca',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        flexShrink: 0,
                      }}
                    >
                      Page {fileItem.sequenceNumber || idx + 1}
                    </span>
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0f172a', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                        {fileItem.originalFileName}
                      </div>
                      <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {fileItem.fileType} &bull; {(fileItem.fileSize / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => downloadFile(fileItem, idx)}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}
                  >
                    <Download size={13} />
                    <span>Download</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '0.85rem', marginTop: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Original upload sequence preserved
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={onClose} className="btn btn-secondary btn-sm">
              Close
            </button>
            {files.length > 1 && (
              <button
                onClick={downloadAll}
                className="btn btn-primary btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Download size={14} />
                <span>Download All ({files.length} Files)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OriginalFilesModal;
