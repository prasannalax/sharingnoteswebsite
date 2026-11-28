import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileImage,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Eye,
  Download,
  RefreshCw,
  Sparkles,
  Plus,
  FileCheck,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

// Supported file format constants
export const SUPPORTED_IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
export const SUPPORTED_DOC_EXTS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'csv'];
export const ALL_SUPPORTED_EXTS = [...SUPPORTED_IMAGE_EXTS, ...SUPPORTED_DOC_EXTS];

const UnifiedFileUpload = ({
  onFileReady,
  onFileCleared,
  defaultSubject = 'Academic Material',
  defaultTitle = 'Notes',
  disabled = false,
  uploadTypeLabel = 'Class Notes / Study Material',
}) => {
  // Mode: 'idle' | 'document' | 'photos'
  const [mode, setMode] = useState('idle');

  // Document state (for single PDF, DOC, DOCX, PPT, PPTX, XLS, TXT)
  const [documentFile, setDocumentFile] = useState(null);

  // Photos state (for multiple or single JPG, JPEG, PNG images)
  const [photoStep, setPhotoStep] = useState('arrange'); // 'arrange' | 'preview'
  const [photoItems, setPhotoItems] = useState([]); // Array of { id, file, name, size, previewUrl }
  const [draggedIndex, setDraggedIndex] = useState(null);

  // Generated PDF state (when converting photos to PDF)
  const [isConverting, setIsConverting] = useState(false);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfFileSize, setPdfFileSize] = useState(0);

  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  // Clean up object URLs on unmount or reset
  useEffect(() => {
    return () => {
      photoItems.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, []);

  // Helper to get extension
  const getExt = (filename) => {
    return (filename.split('.').pop() || '').toLowerCase();
  };

  // Helper to determine document icon and label
  const getDocVisuals = (filename) => {
    const ext = getExt(filename);
    if (ext === 'pdf') {
      return { icon: <FileText size={28} color="#ef4444" />, label: 'PDF Document', color: '#ef4444', bg: '#fee2e2' };
    }
    if (['doc', 'docx'].includes(ext)) {
      return { icon: <FileText size={28} color="#2563eb" />, label: 'Word Document', color: '#2563eb', bg: '#dbeafe' };
    }
    if (['ppt', 'pptx'].includes(ext)) {
      return { icon: <Presentation size={28} color="#ea580c" />, label: 'PowerPoint Presentation', color: '#ea580c', bg: '#ffedd5' };
    }
    if (['xls', 'xlsx', 'csv'].includes(ext)) {
      return { icon: <FileSpreadsheet size={28} color="#16a34a" />, label: 'Excel Spreadsheet', color: '#16a34a', bg: '#dcfce7' };
    }
    if (ext === 'txt') {
      return { icon: <FileText size={28} color="#475569" />, label: 'Text Document', color: '#475569', bg: '#f1f5f9' };
    }
    return { icon: <FileText size={28} color="#6366f1" />, label: 'Academic Document', color: '#6366f1', bg: '#e0e7ff' };
  };

  // Reset entire upload selection
  const resetUpload = () => {
    photoItems.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);

    setMode('idle');
    setDocumentFile(null);
    setPhotoItems([]);
    setPhotoStep('arrange');
    setPdfBlob(null);
    setPdfBlobUrl('');
    setPdfFileName('');
    setPdfFileSize(0);
    setError('');

    if (fileInputRef.current) fileInputRef.current.value = '';
    if (onFileCleared) onFileCleared();
  };

  // Main file selection handler
  const handleFilesSelect = (e) => {
    const rawFiles = Array.from(e.target.files || []);
    if (rawFiles.length === 0) return;

    setError('');

    // Check size limit: 30MB each
    for (const f of rawFiles) {
      if (f.size > 30 * 1024 * 1024) {
        setError(`File "${f.name}" exceeds the 30MB file size limit.`);
        return;
      }
    }

    const hasImages = rawFiles.some((f) => SUPPORTED_IMAGE_EXTS.includes(getExt(f.name)));
    const hasDocuments = rawFiles.some((f) => SUPPORTED_DOC_EXTS.includes(getExt(f.name)));

    // IMPORTANT RULE: Do not mix image-to-PDF conversion with normal document uploads in the same selection batch
    if (hasImages && hasDocuments) {
      setError(
        'Mixed file types selected! Please select either photos (to automatically combine into a PDF) or document files (PDF, DOCX, PPT, XLS, TXT) one at a time.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Check for unsupported files
    const unsupported = rawFiles.filter((f) => !ALL_SUPPORTED_EXTS.includes(getExt(f.name)));
    if (unsupported.length > 0) {
      setError(
        `Unsupported format for file "${unsupported[0].name}". Supported formats: Images (JPG, JPEG, PNG, WEBP), Documents (PDF, DOC, DOCX), Presentations (PPT, PPTX), Spreadsheets (XLS, XLSX, CSV), Text (TXT).`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // ----------------------------------------------------
    // CASE A: User selected PHOTO(S) -> Special Photo Mode
    // ----------------------------------------------------
    if (hasImages) {
      const newPhotoItems = rawFiles.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        name: file.name,
        size: file.size,
        previewUrl: URL.createObjectURL(file),
      }));

      const combinedPhotos = mode === 'photos' ? [...photoItems, ...newPhotoItems] : newPhotoItems;

      setMode('photos');
      setPhotoStep('arrange');
      setPhotoItems(combinedPhotos);
      setPdfBlob(null);
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl('');

      // Signal parent that a file is in progress (not ready yet until converted)
      if (onFileCleared) onFileCleared();

      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // ----------------------------------------------------
    // CASE B: User selected a DOCUMENT (PDF, DOC, DOCX, PPT, PPTX, XLS, TXT)
    // Upload original file in original format. DO NOT convert to PDF!
    // ----------------------------------------------------
    if (hasDocuments) {
      const selectedDoc = rawFiles[0]; // Take primary document
      setMode('document');
      setDocumentFile(selectedDoc);
      setError('');

      if (onFileReady) {
        onFileReady(selectedDoc, {
          isConvertedPdf: false,
          originalType: getExt(selectedDoc.name),
          originalFileName: selectedDoc.name,
        });
      }

      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Photo manipulation: remove single photo
  const removePhoto = (index) => {
    setPhotoItems((prev) => {
      const target = prev[index];
      if (target && target.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const updated = prev.filter((_, idx) => idx !== index);
      if (updated.length === 0) {
        resetUpload();
      }
      return updated;
    });
  };

  // Photo manipulation: reorder
  const movePhoto = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= photoItems.length) return;
    setPhotoItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  // Drag and Drop
  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) return;
    movePhoto(draggedIndex, targetIndex);
    setDraggedIndex(null);
  };

  // Helper: Read file buffer
  const readFileAsArrayBuffer = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  };

  // Convert arranged photos into ONE combined PDF using pdf-lib
  const handleConvertPhotosToPdf = async () => {
    if (photoItems.length === 0) {
      setError('Please select at least one photo to convert into a PDF.');
      return;
    }

    try {
      setIsConverting(true);
      setError('');

      const pdfDoc = await PDFDocument.create();
      const A4_WIDTH = 595.28;
      const A4_HEIGHT = 841.89;
      const MARGIN = 20;

      for (let i = 0; i < photoItems.length; i++) {
        const item = photoItems[i];
        const { file } = item;
        const imageBytes = await readFileAsArrayBuffer(file);
        let embeddedImage;

        const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');

        try {
          if (isPng) {
            embeddedImage = await pdfDoc.embedPng(imageBytes);
          } else {
            embeddedImage = await pdfDoc.embedJpg(imageBytes);
          }
        } catch (embedErr) {
          // Canvas rendering fallback for progressive JPEG or WebP
          const fallbackJpegBytes = await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              canvas.toBlob(
                async (blob) => {
                  if (!blob) return reject(new Error('Canvas conversion failed'));
                  const buf = await blob.arrayBuffer();
                  resolve(buf);
                },
                'image/jpeg',
                0.92
              );
            };
            img.onerror = () => reject(new Error(`Could not load image: ${file.name}`));
            img.src = URL.createObjectURL(file);
          });

          embeddedImage = await pdfDoc.embedJpg(fallbackJpegBytes);
        }

        const imgWidth = embeddedImage.width;
        const imgHeight = embeddedImage.height;
        const maxWidth = A4_WIDTH - MARGIN * 2;
        const maxHeight = A4_HEIGHT - MARGIN * 2;

        const scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight);
        const drawWidth = imgWidth * scale;
        const drawHeight = imgHeight * scale;

        const x = (A4_WIDTH - drawWidth) / 2;
        const y = (A4_HEIGHT - drawHeight) / 2;

        const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
        page.drawImage(embeddedImage, {
          x,
          y,
          width: drawWidth,
          height: drawHeight,
        });
      }

      const generatedPdfBytes = await pdfDoc.save();
      const generatedBlob = new Blob([generatedPdfBytes], { type: 'application/pdf' });

      const cleanSubj = (defaultSubject || 'Academic').replace(/[^a-zA-Z0-9]/g, '_');
      const cleanTop = (defaultTitle || 'Notes').replace(/[^a-zA-Z0-9]/g, '_');
      const outFileName = `Class_Notes_${cleanSubj}_${cleanTop}.pdf`;

      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      const newBlobUrl = URL.createObjectURL(generatedBlob);

      setPdfBlob(generatedBlob);
      setPdfBlobUrl(newBlobUrl);
      setPdfFileName(outFileName);
      setPdfFileSize(generatedBlob.size);

      // Create a standard File object to pass to the parent form
      const pdfFileObj = new File([generatedBlob], outFileName, { type: 'application/pdf' });

      // Notify parent component that the generated PDF is ready for upload!
      if (onFileReady) {
        onFileReady(pdfFileObj, {
          isConvertedPdf: true,
          pageCount: photoItems.length,
          originalType: 'photos_to_pdf',
          originalFileName: outFileName,
        });
      }

      setPhotoStep('preview');
    } catch (err) {
      console.error('Error generating PDF from photos:', err);
      setError(`Failed to convert photos to PDF: ${err.message || 'Unknown error'}`);
    } finally {
      setIsConverting(false);
    }
  };

  // Download locally for verification
  const handleDownloadPdfLocally = () => {
    if (!pdfBlobUrl) return;
    const a = document.createElement('a');
    a.href = pdfBlobUrl;
    a.download = pdfFileName || 'Class_Notes.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Open full preview in new tab
  const handleOpenPdfFullTab = () => {
    if (!pdfBlobUrl) return;
    window.open(pdfBlobUrl, '_blank');
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        multiple
        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.png,.jpg,.jpeg,.webp"
        onChange={handleFilesSelect}
        disabled={disabled}
      />

      {/* Error Banner */}
      {error && (
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: '#fee2e2',
            color: '#b91c1c',
            borderRadius: '8px',
            fontSize: '0.85rem',
            marginBottom: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* ----------------------------------------------------
          STATE 1: IDLE / DROPZONE (NO FILE SELECTED YET)
         ---------------------------------------------------- */}
      {mode === 'idle' && (
        <div
          style={{
            border: '2px dashed #cbd5e1',
            borderRadius: '12px',
            padding: '1.5rem 1.25rem',
            textAlign: 'center',
            backgroundColor: '#f8fafc',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s ease',
          }}
          onClick={() => !disabled && fileInputRef.current && fileInputRef.current.click()}
        >
          <UploadCloud size={36} color="#4f46e5" style={{ margin: '0 auto 0.5rem' }} />
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
            Click to select academic files or drop them here
          </div>
          <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.35rem auto 0.65rem auto', maxWidth: '520px' }}>
            Supports <strong>Documents</strong> (PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT) and <strong>Photos</strong> (JPG, JPEG, PNG).
          </p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: '#eef2ff',
              color: '#4338ca',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '0.72rem',
              fontWeight: 600,
            }}
          >
            <Sparkles size={13} />
            <span>Photos are automatically compiled into ONE ordered PDF! Documents upload in original format.</span>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          STATE 2: DOCUMENT MODE (PDF, DOCX, PPT, XLS, TXT)
          Stored and uploaded in original format without conversion
         ---------------------------------------------------- */}
      {mode === 'document' && documentFile && (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '1rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '10px',
                  backgroundColor: getDocVisuals(documentFile.name).bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {getDocVisuals(documentFile.name).icon}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    color: '#0f172a',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    maxWidth: '380px',
                  }}
                  title={documentFile.name}
                >
                  {documentFile.name}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                  <span
                    style={{
                      backgroundColor: getDocVisuals(documentFile.name).bg,
                      color: getDocVisuals(documentFile.name).color,
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '4px',
                    }}
                  >
                    {getDocVisuals(documentFile.name).label}
                  </span>
                  <span>&bull;</span>
                  <span>{(documentFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  backgroundColor: '#ecfdf5',
                  color: '#047857',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={13} /> Original format preserved
              </span>

              <button
                type="button"
                onClick={resetUpload}
                disabled={disabled}
                className="btn-icon btn-secondary btn-sm"
                title="Change File"
                style={{ color: '#ef4444' }}
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          STATE 3: PHOTO MODE (MULTIPLE/SINGLE PHOTOS)
         ---------------------------------------------------- */}
      {mode === 'photos' && (
        <div>
          {/* Sub-step 1: Arrange Photos */}
          {photoStep === 'arrange' && (
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '1rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.75rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                    Arrange Photo Sequence (Drag or use arrows to order):
                  </span>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {photoItems.length} {photoItems.length === 1 ? 'photo' : 'photos'} will be automatically compiled into ONE PDF document.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    disabled={disabled}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Plus size={13} /> Add More Photos
                  </button>
                  <button
                    type="button"
                    onClick={resetUpload}
                    disabled={disabled}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.75rem', color: '#ef4444' }}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Grid of photo thumbnails */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                  gap: '0.75rem',
                  maxHeight: '260px',
                  overflowY: 'auto',
                  padding: '0.6rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '1rem',
                }}
              >
                {photoItems.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, idx)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, idx)}
                    style={{
                      backgroundColor: '#ffffff',
                      border: draggedIndex === idx ? '2px dashed #4f46e5' : '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '0.45rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      position: 'relative',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      cursor: 'grab',
                    }}
                  >
                    {/* Page Badge */}
                    <span
                      style={{
                        position: 'absolute',
                        top: '6px',
                        left: '6px',
                        backgroundColor: '#4338ca',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.68rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        zIndex: 2,
                      }}
                    >
                      Page {idx + 1}
                    </span>

                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePhoto(idx);
                      }}
                      style={{
                        position: 'absolute',
                        top: '6px',
                        right: '6px',
                        backgroundColor: 'rgba(239, 68, 68, 0.9)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '4px',
                        width: '20px',
                        height: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        zIndex: 2,
                      }}
                      title="Remove Photo"
                    >
                      <Trash2 size={11} />
                    </button>

                    {/* Thumbnail */}
                    <div
                      style={{
                        width: '100%',
                        height: '95px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: '#f1f5f9',
                        borderRadius: '6px',
                        overflow: 'hidden',
                        marginTop: '1.25rem',
                        marginBottom: '0.35rem',
                      }}
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    </div>

                    <div
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: '#334155',
                        width: '100%',
                        textAlign: 'center',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={item.name}
                    >
                      {item.name}
                    </div>

                    <div style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                      {(item.size / (1024 * 1024)).toFixed(2)} MB
                    </div>

                    {/* Arrow controls */}
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.25rem',
                        marginTop: '0.35rem',
                        width: '100%',
                        justifyContent: 'center',
                      }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          movePhoto(idx, idx - 1);
                        }}
                        disabled={idx === 0}
                        className="btn-icon btn-secondary btn-sm"
                        style={{ padding: '2px 4px', height: '22px' }}
                        title="Move Left (Earlier Page)"
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          movePhoto(idx, idx + 1);
                        }}
                        disabled={idx === photoItems.length - 1}
                        className="btn-icon btn-secondary btn-sm"
                        style={{ padding: '2px 4px', height: '22px' }}
                        title="Move Right (Later Page)"
                      >
                        <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Conversion Trigger Button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={handleConvertPhotosToPdf}
                  disabled={isConverting || photoItems.length === 0}
                  className="btn btn-primary"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.55rem 1.25rem',
                    fontWeight: 700,
                  }}
                >
                  {isConverting ? (
                    <>
                      <RefreshCw size={15} className="spin" />
                      <span>Converting Photos to PDF...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      <span>
                        Convert {photoItems.length === 1 ? 'Photo' : `${photoItems.length} Photos`} to PDF
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Sub-step 2: PDF Preview & Verification */}
          {photoStep === 'preview' && (
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '1rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: '8px',
                  padding: '0.65rem 1rem',
                  marginBottom: '0.85rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileCheck size={20} color="#059669" />
                  <div>
                    <span style={{ fontWeight: 700, color: '#065f46', fontSize: '0.85rem' }}>
                      PDF Generated from {photoItems.length} {photoItems.length === 1 ? 'Photo' : 'Photos'}
                    </span>
                    <div style={{ fontSize: '0.75rem', color: '#047857' }}>
                      {pdfFileName} &bull; {(pdfFileSize / (1024 * 1024)).toFixed(2)} MB &bull; Ready for upload
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    onClick={handleOpenPdfFullTab}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                    title="Open full PDF preview in a new tab"
                  >
                    <Eye size={13} color="#4f46e5" />
                    <span>Preview PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPdfLocally}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                    title="Download PDF to local device before uploading"
                  >
                    <Download size={13} color="#059669" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>

              {/* Embedded PDF iframe */}
              <div
                style={{
                  width: '100%',
                  height: '320px',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f1f5f9',
                  marginBottom: '0.85rem',
                }}
              >
                {pdfBlobUrl ? (
                  <iframe
                    src={pdfBlobUrl}
                    title="Generated Class Notes PDF Preview"
                    style={{ width: '100%', height: '100%', border: 'none' }}
                  />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#64748b' }}>
                    Loading preview...
                  </div>
                )}
              </div>

              {/* Rearrange / Back button */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setPhotoStep('arrange')}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <ArrowLeft size={13} />
                  <span>Go Back and Rearrange Photos</span>
                </button>

                <button
                  type="button"
                  onClick={resetUpload}
                  className="btn btn-secondary btn-sm"
                  style={{ color: '#ef4444' }}
                >
                  Change File
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default UnifiedFileUpload;
