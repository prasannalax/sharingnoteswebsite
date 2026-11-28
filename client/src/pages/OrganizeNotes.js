import React, { useState, useEffect } from 'react';
import {
  FolderTree,
  Folder,
  BookOpen,
  Calendar,
  Award,
  Eye,
  Download,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  UploadCloud,
  FileText,
  ShieldCheck,
  CheckCircle2,
  HelpCircle,
  Clock,
  Layers,
  Sparkles,
  FileCheck,
} from 'lucide-react';
import api from '../services/api';
import FilePreviewModal from '../components/FilePreviewModal';
import UploadSyllabusModal from '../components/UploadSyllabusModal';
import UploadStudyMaterialModal from '../components/UploadStudyMaterialModal';
import RequestNotesModal from '../components/RequestNotesModal';
import OriginalFilesModal from '../components/OriginalFilesModal';
import { useAuth } from '../context/AuthContext';
import { getStudentSection, getStudentRoll } from '../utils/sectionHelper';

const OrganizeNotes = () => {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Structured Academic Directory Data
  const [directoryData, setDirectoryData] = useState({
    department: 'CSE',
    studyMaterials: {},
    syllabuses: {},
    allSubjects: [],
  });

  // Navigation State (Breadcrumbs)
  // Example path: ['CSE', 'CSE Study Materials', 'Computer Networks', 'Class Notes']
  const [navPath, setNavPath] = useState(['CSE', 'CSE Study Materials']);

  // Left tree expansion state
  const [expandedNodes, setExpandedNodes] = useState({
    cse: true,
    materials: true,
    syllabus: true,
  });

  // Modals state
  const [previewNote, setPreviewNote] = useState(null);
  const [showSyllabusModal, setShowSyllabusModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [modalSubject, setModalSubject] = useState('');

  const token = localStorage.getItem('token') || '';

  const fetchDirectory = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/notes/categories/hierarchy');
      const data = res.data?.data || {};

      setDirectoryData({
        department: data.department || 'CSE',
        studyMaterials: data.studyMaterials || {},
        syllabuses: data.syllabuses || {},
        allSubjects: data.allSubjects || Object.keys(data.studyMaterials || {}),
      });
    } catch (err) {
      console.error('Error fetching academic directory:', err);
      setError('Failed to load Academic Directory. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDirectory();
  }, []);

  const toggleNode = (nodeKey, e) => {
    if (e) e.stopPropagation();
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeKey]: !prev[nodeKey],
    }));
  };

  // Breadcrumb navigation helpers
  const navigateTo = (pathArray) => {
    setNavPath(pathArray);
  };

  const navigateBack = () => {
    if (navPath.length > 1) {
      setNavPath(navPath.slice(0, navPath.length - 1));
    }
  };

  const currentLevel = navPath.length;
  const currentRoot = navPath[0] || 'CSE';
  const currentCategory = navPath[1] || ''; // 'CSE Study Materials' | 'Syllabus'
  const currentSubject = navPath[2] || '';
  const currentSubFolder = navPath[3] || ''; // 'Class Notes' | 'Other Study Materials'
  const currentDateFolder = navPath[4] || ''; // e.g. '02-11-2026'

  const activeSubjectMaterials = directoryData.studyMaterials[currentSubject] || {
    classNotes: {},
    otherMaterials: [],
    other: [],
    allNotes: [],
    totalClassNotes: 0,
    totalOtherMaterials: 0,
    totalFiles: 0,
  };

  const activeSyllabus = currentSubject ? directoryData.syllabuses[currentSubject] : null;

  return (
    <div className="container" style={{ paddingBottom: '3rem' }}>
      {/* Page Title & Status Banner */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <span className="badge badge-student">CSE Department Portal</span>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Section: <strong>{getStudentSection(user) || 'CSE'}</strong> &bull; Roll: <strong>{getStudentRoll(user) || 'N/A'}</strong>
              </span>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Academic Directory
            </h1>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem' }}>
            {user?.role === 'student' && (
              <button
                onClick={() => {
                  setModalSubject(currentSubject || (directoryData.allSubjects?.[0] || ''));
                  setShowRequestModal(true);
                }}
                className="btn btn-secondary btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                title="Request class notes from classmates"
              >
                <HelpCircle size={15} color="#6366f1" />
                <span>Request Class Notes</span>
              </button>
            )}

            <button
              onClick={() => {
                setModalSubject(currentSubject || (directoryData.allSubjects?.[0] || ''));
                setShowMaterialModal(true);
              }}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              title="Upload reference books, PPTs, questions, lab manuals"
            >
              <UploadCloud size={15} color="#4f46e5" />
              <span>Upload Study Material</span>
            </button>

            <button
              onClick={() => {
                setModalSubject(currentSubject || (directoryData.allSubjects?.[0] || ''));
                setShowSyllabusModal(true);
              }}
              className="btn btn-primary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              title="Upload or update official subject syllabus"
            >
              <FileText size={15} />
              <span>Upload Syllabus</span>
            </button>
          </div>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div
          style={{
            padding: '1rem',
            backgroundColor: '#fee2e2',
            color: '#b91c1c',
            borderRadius: '8px',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <button onClick={fetchDirectory} className="btn btn-sm btn-secondary">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
          <RefreshCw size={28} className="spin" style={{ margin: '0 auto 0.75rem auto', color: '#6366f1' }} />
          <p>Loading Academic Directory structure...</p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '290px 1fr',
            gap: '1.5rem',
            alignItems: 'start',
          }}
        >
          {/* ========================================================
              LEFT COLUMN: EXACT FOLDER TREE NAVIGATION
             ======================================================== */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              padding: '1.15rem 0.9rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            {/* Tree Root: ACADEMIC DIRECTORY */}
            <div
              onClick={() => navigateTo(['CSE', 'CSE Study Materials'])}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.4rem 0.5rem',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: 800,
                fontSize: '0.85rem',
                letterSpacing: '0.04em',
                color: '#1e293b',
                marginBottom: '0.4rem',
              }}
            >
              <FolderTree size={17} color="#4f46e5" />
              <span>ACADEMIC DIRECTORY</span>
            </div>

            {/* Level 1: CSE */}
            <div style={{ paddingLeft: '0.85rem' }}>
              <div>
                <div
                  onClick={() => {
                    toggleNode('cse');
                    navigateTo(['CSE']);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.4rem 0.5rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    color: currentCategory === '' ? '#4f46e5' : '#1e293b',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                  }}
                >
                  <span onClick={(e) => toggleNode('cse', e)} style={{ display: 'flex', alignItems: 'center' }}>
                    {expandedNodes.cse ? <ChevronDown size={14} color="#64748b" /> : <ChevronRight size={14} color="#64748b" />}
                  </span>
                  <Folder size={16} color="#3b82f6" />
                  <span>CSE</span>
                </div>

                {expandedNodes.cse && (
                  <div style={{ paddingLeft: '1.1rem', marginTop: '0.2rem' }}>
                    {/* 1. CSE Study Materials Folder */}
                    <div>
                      <div
                        onClick={() => navigateTo(['CSE', 'CSE Study Materials'])}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.4rem 0.5rem',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          backgroundColor: currentCategory === 'CSE Study Materials' && !currentSubject ? '#eef2ff' : 'transparent',
                          color: currentCategory === 'CSE Study Materials' && !currentSubject ? '#4f46e5' : '#1e293b',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span onClick={(e) => toggleNode('materials', e)} style={{ display: 'flex', alignItems: 'center' }}>
                            {expandedNodes.materials ? <ChevronDown size={14} color="#64748b" /> : <ChevronRight size={14} color="#64748b" />}
                          </span>
                          <Folder size={16} color="#3b82f6" />
                          <span>CSE Study Materials</span>
                        </div>
                      </div>

                      {/* Expanded Subjects inside Study Materials */}
                      {expandedNodes.materials && (
                        <div style={{ paddingLeft: '1.25rem', marginTop: '0.15rem', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                          {directoryData.allSubjects.map((subj) => {
                            const isSelected = currentCategory === 'CSE Study Materials' && currentSubject === subj;
                            const subjKey = `materials_${subj}`;
                            const isSubjExpanded = expandedNodes[subjKey];

                            return (
                              <div key={subj}>
                                <div
                                  onClick={() => {
                                    toggleNode(subjKey);
                                    navigateTo(['CSE', 'CSE Study Materials', subj]);
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '0.35rem 0.5rem',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    backgroundColor: isSelected && !currentSubFolder ? '#4f46e5' : 'transparent',
                                    color: isSelected && !currentSubFolder ? '#ffffff' : '#334155',
                                    fontWeight: isSelected ? 600 : 500,
                                    fontSize: '0.825rem',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    <span onClick={(e) => toggleNode(subjKey, e)} style={{ display: 'flex', alignItems: 'center' }}>
                                      {isSubjExpanded ? <ChevronDown size={13} color={isSelected && !currentSubFolder ? '#ffffff' : '#64748b'} /> : <ChevronRight size={13} color={isSelected && !currentSubFolder ? '#ffffff' : '#64748b'} />}
                                    </span>
                                    <Folder size={15} color={isSelected && !currentSubFolder ? '#ffffff' : '#3b82f6'} />
                                    <span title={subj}>{subj}</span>
                                  </div>
                                </div>

                                {/* ONLY TWO SUB-FOLDERS: Class Notes and Other Study Materials */}
                                {isSubjExpanded && (
                                  <div style={{ paddingLeft: '1.25rem', marginTop: '0.1rem', display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                                    {/* 1. Class Notes */}
                                    <div
                                      onClick={() => navigateTo(['CSE', 'CSE Study Materials', subj, 'Class Notes'])}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        padding: '0.3rem 0.45rem',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        fontSize: '0.8rem',
                                        color: isSelected && currentSubFolder === 'Class Notes' ? '#4f46e5' : '#475569',
                                        backgroundColor: isSelected && currentSubFolder === 'Class Notes' ? '#eef2ff' : 'transparent',
                                        fontWeight: isSelected && currentSubFolder === 'Class Notes' ? 700 : 500,
                                      }}
                                    >
                                      <Folder size={14} color="#6366f1" />
                                      <span>Class Notes</span>
                                    </div>

                                    {/* 2. Other Study Materials */}
                                    <div
                                      onClick={() => navigateTo(['CSE', 'CSE Study Materials', subj, 'Other Study Materials'])}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        padding: '0.3rem 0.45rem',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        fontSize: '0.8rem',
                                        color: isSelected && currentSubFolder === 'Other Study Materials' ? '#4f46e5' : '#475569',
                                        backgroundColor: isSelected && currentSubFolder === 'Other Study Materials' ? '#eef2ff' : 'transparent',
                                        fontWeight: isSelected && currentSubFolder === 'Other Study Materials' ? 700 : 500,
                                      }}
                                    >
                                      <Folder size={14} color="#6366f1" />
                                      <span>Other Study Materials</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 2. Syllabus Folder */}
                    <div style={{ marginTop: '0.5rem' }}>
                      <div
                        onClick={() => navigateTo(['CSE', 'Syllabus'])}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.4rem 0.5rem',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          backgroundColor: currentCategory === 'Syllabus' && !currentSubject ? '#eef2ff' : 'transparent',
                          color: currentCategory === 'Syllabus' && !currentSubject ? '#4f46e5' : '#1e293b',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span onClick={(e) => toggleNode('syllabus', e)} style={{ display: 'flex', alignItems: 'center' }}>
                            {expandedNodes.syllabus ? <ChevronDown size={14} color="#64748b" /> : <ChevronRight size={14} color="#64748b" />}
                          </span>
                          <Folder size={16} color="#3b82f6" />
                          <span>Syllabus</span>
                        </div>
                        <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                          {Object.keys(directoryData.syllabuses).length} uploaded
                        </span>
                      </div>

                      {/* Syllabus Subjects List (Matching screenshot with red PDF icon & green 1 syllabus badge) */}
                      {expandedNodes.syllabus && (
                        <div style={{ paddingLeft: '1.25rem', marginTop: '0.2rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          {directoryData.allSubjects.map((subj) => {
                            const isSelected = currentCategory === 'Syllabus' && currentSubject === subj;
                            const hasSyllabus = !!directoryData.syllabuses[subj];

                            return (
                              <div
                                key={subj}
                                onClick={() => navigateTo(['CSE', 'Syllabus', subj])}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '0.35rem 0.5rem',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  backgroundColor: isSelected ? '#eef2ff' : 'transparent',
                                  color: isSelected ? '#4f46e5' : '#334155',
                                  fontWeight: isSelected ? 700 : 500,
                                  fontSize: '0.825rem',
                                  transition: 'background 0.15s ease',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  <FileText size={15} color="#ef4444" />
                                  <span title={subj}>{subj}</span>
                                </div>

                                {hasSyllabus ? (
                                  <span
                                    style={{
                                      backgroundColor: '#d1fae5',
                                      color: '#065f46',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      padding: '1px 8px',
                                      borderRadius: '10px',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    1 syllabus
                                  </span>
                                ) : (
                                  <span
                                    style={{
                                      backgroundColor: '#f1f5f9',
                                      color: '#94a3b8',
                                      fontSize: '0.7rem',
                                      padding: '1px 6px',
                                      borderRadius: '10px',
                                    }}
                                  >
                                    0 syllabus
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ========================================================
              RIGHT COLUMN: INTERACTIVE DIRECTORY & BREADCRUMBS VIEW
             ======================================================== */}
          <div>
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                padding: '1.5rem',
                minHeight: '620px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              {/* Breadcrumb Navigation Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '1rem',
                  borderBottom: '1px solid #f1f5f9',
                  marginBottom: '1.25rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                  {navPath.length > 1 && (
                    <button
                      onClick={navigateBack}
                      className="btn-icon btn-secondary btn-sm"
                      style={{ marginRight: '0.25rem' }}
                      title="Back to parent folder"
                    >
                      <ArrowLeft size={16} />
                    </button>
                  )}

                  <span
                    onClick={() => navigateTo(['CSE', 'CSE Study Materials'])}
                    style={{ cursor: 'pointer', color: '#6366f1', fontWeight: 600 }}
                  >
                    ACADEMIC DIRECTORY
                  </span>

                  {navPath.map((item, idx) => {
                    const isLast = idx === navPath.length - 1;
                    const pathSlice = navPath.slice(0, idx + 1);

                    return (
                      <React.Fragment key={idx}>
                        <ChevronRight size={14} color="#94a3b8" />
                        <span
                          onClick={() => !isLast && navigateTo(pathSlice)}
                          style={{
                            cursor: isLast ? 'default' : 'pointer',
                            color: isLast ? '#0f172a' : '#6366f1',
                            fontWeight: isLast ? 700 : 500,
                          }}
                        >
                          {item}
                        </span>
                      </React.Fragment>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <button
                    onClick={fetchDirectory}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.35rem 0.65rem' }}
                    title="Refresh directory data"
                  >
                    <RefreshCw size={14} /> Refresh
                  </button>
                </div>
              </div>

              {/* ------------------------------------------------------------------
                  VIEW 1: Root CSE (Displays CSE Study Materials & Syllabus)
                 ------------------------------------------------------------------ */}
              {currentLevel === 1 && (
                <div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.25rem' }}>
                    Computer Science & Engineering
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                    Select a category to view student study materials or the centralized department syllabus.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                    {/* CSE Study Materials Folder Card */}
                    <div
                      onClick={() => navigateTo(['CSE', 'CSE Study Materials'])}
                      className="card"
                      style={{
                        padding: '1.5rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#6366f1';
                        e.currentTarget.style.transform = 'translateY(-2px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#e2e8f0';
                        e.currentTarget.style.transform = 'none';
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Folder size={24} color="#4338ca" />
                        </div>
                        <div>
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                            CSE Study Materials
                          </h3>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {directoryData.allSubjects.length} subjects &bull; Section-specific notes
                          </span>
                        </div>
                      </div>
                      <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>
                        Access Class Notes organized by lecture dates and Other Study Materials (PDFs, PPTs, questions).
                      </p>
                    </div>

                    {/* Syllabus Folder Card */}
                    <div
                      onClick={() => navigateTo(['CSE', 'Syllabus'])}
                      className="card"
                      style={{
                        padding: '1.5rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#10b981';
                        e.currentTarget.style.transform = 'translateY(-2px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#e2e8f0';
                        e.currentTarget.style.transform = 'none';
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#d1fae5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <FileText size={24} color="#047857" />
                        </div>
                        <div>
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                            Syllabus
                          </h3>
                          <span style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>
                            Common across all CSE sections (CSE 1&ndash;4)
                          </span>
                        </div>
                      </div>
                      <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>
                        View, download, or contribute official subject syllabus documents with duplicate prevention.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 2: CSE Study Materials (Subject Folders List)
                 ------------------------------------------------------------------ */}
              {currentLevel === 2 && currentCategory === 'CSE Study Materials' && (
                <div>
                  <div style={{ marginBottom: '1.25rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                      CSE Study Materials
                    </h2>
                    <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
                      Select a subject folder to view Class Notes and Other Study Materials.
                    </p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1rem' }}>
                    {directoryData.allSubjects.map((subj) => {
                      const mat = directoryData.studyMaterials[subj] || { totalFiles: 0, classNotes: {}, otherMaterials: [] };
                      const datesCount = Object.keys(mat.classNotes || {}).length;
                      const otherCount = (mat.otherMaterials || []).length;

                      return (
                        <div
                          key={subj}
                          onClick={() => navigateTo(['CSE', 'CSE Study Materials', subj])}
                          className="card"
                          style={{
                            padding: '1.25rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            border: '1px solid #e2e8f0',
                            backgroundColor: '#f8fafc',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = '#6366f1';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = '#e2e8f0';
                            e.currentTarget.style.transform = 'none';
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
                            <Folder size={20} color="#4f46e5" />
                            <h3 style={{ fontSize: '0.98rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                              {subj}
                            </h3>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', gap: '0.6rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                            <span><strong>{mat.totalFiles || 0}</strong> {mat.totalFiles === 1 ? 'file' : 'files'}</span>
                            <span>&bull;</span>
                            <span>{datesCount} lecture dates</span>
                            <span>&bull;</span>
                            <span>{otherCount} other materials</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 3: Inside a Specific Subject (e.g. Computer Networks)
                  Requirement: DISPLAY ONLY TWO FOLDERS:
                  1. Class Notes
                  2. Other Study Materials
                 ------------------------------------------------------------------ */}
              {currentLevel === 3 && currentCategory === 'CSE Study Materials' && (
                <div>
                  <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <span className="badge badge-student" style={{ marginBottom: '0.25rem' }}>
                        CSE Study Materials
                      </span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        {currentSubject}
                      </h2>
                    </div>
                    <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                      {activeSubjectMaterials.totalFiles || 0} total materials for Section {getStudentSection(user) || 'CSE'}
                    </span>
                  </div>

                  {/* ONLY TWO FOLDERS DISPLAYED */}
                  <div style={{ marginBottom: '1.5rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                      {/* FOLDER 1: Class Notes */}
                      <div
                        onClick={() => navigateTo(['CSE', 'CSE Study Materials', currentSubject, 'Class Notes'])}
                        className="card"
                        style={{
                          padding: '1.5rem',
                          cursor: 'pointer',
                          backgroundColor: '#f8fafc',
                          border: '1.5px solid #e2e8f0',
                          borderRadius: '12px',
                          transition: 'all 0.2s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = '#6366f1';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = '#e2e8f0';
                          e.currentTarget.style.transform = 'none';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.6rem' }}>
                          <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Folder size={22} color="#4338ca" />
                          </div>
                          <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                              Class Notes
                            </h3>
                            <span style={{ fontSize: '0.78rem', color: '#6366f1', fontWeight: 600 }}>
                              {Object.keys(activeSubjectMaterials.classNotes || {}).length} lecture dates &bull; {activeSubjectMaterials.totalClassNotes || 0} notes
                            </span>
                          </div>
                        </div>
                        <p style={{ fontSize: '0.825rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                          Lecture notes uploaded in response to student Class Notes Requests. Automatically organized into class date folders.
                        </p>
                      </div>

                      {/* FOLDER 2: Other Study Materials */}
                      <div
                        onClick={() => navigateTo(['CSE', 'CSE Study Materials', currentSubject, 'Other Study Materials'])}
                        className="card"
                        style={{
                          padding: '1.5rem',
                          cursor: 'pointer',
                          backgroundColor: '#f8fafc',
                          border: '1.5px solid #e2e8f0',
                          borderRadius: '12px',
                          transition: 'all 0.2s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = '#6366f1';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = '#e2e8f0';
                          e.currentTarget.style.transform = 'none';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.6rem' }}>
                          <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Folder size={22} color="#475569" />
                          </div>
                          <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                              Other Study Materials
                            </h3>
                            <span style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600 }}>
                              {(activeSubjectMaterials.otherMaterials || []).length} resources available
                            </span>
                          </div>
                        </div>
                        <p style={{ fontSize: '0.825rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                          Reference PDFs, textbooks, subject PPTs, important questions, previous question papers, and lab manuals.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Summary of all notes in this subject */}
                  <div>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#475569', marginBottom: '0.75rem' }}>
                      Recent Documents in {currentSubject}:
                    </h4>

                    {activeSubjectMaterials.allNotes.length === 0 ? (
                      <div className="card" style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                        No files uploaded for {currentSubject} yet in this section.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {activeSubjectMaterials.allNotes.slice(0, 5).map((note) => (
                          <NoteItemRow key={note._id} note={note} onPreview={setPreviewNote} token={token} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 4: Inside Class Notes Folder
                  Shows date folders (e.g. 02-11-2026) connected to Notes Requests
                 ------------------------------------------------------------------ */}
              {currentLevel === 4 && currentSubFolder === 'Class Notes' && (
                <div>
                  <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <span className="badge badge-student" style={{ marginBottom: '0.25rem' }}>
                        {currentSubject} &bull; Class Notes
                      </span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Class Notes (Grouped by Lecture Date)
                      </h2>
                      <p style={{ fontSize: '0.825rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
                        Created automatically when students fulfill Class Notes Requests. Notes on the same date are grouped together.
                      </p>
                    </div>

                    {user?.role === 'student' && (
                      <button
                        onClick={() => {
                          setModalSubject(currentSubject);
                          setShowRequestModal(true);
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                      >
                        <HelpCircle size={15} />
                        <span>Request Class Notes</span>
                      </button>
                    )}
                  </div>

                  {Object.keys(activeSubjectMaterials.classNotes || {}).length === 0 ? (
                    <div className="card" style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1' }}>
                      <Calendar size={36} color="#94a3b8" style={{ margin: '0 auto 0.75rem auto' }} />
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                        No Class Notes for {currentSubject} Yet
                      </h3>
                      <p style={{ color: '#64748b', fontSize: '0.85rem', maxWidth: '440px', margin: '0 auto 1.25rem auto' }}>
                        Class notes are uploaded by classmates when responding to Class Notes Requests. Need notes for a class? Submit a request below!
                      </p>
                      {user?.role === 'student' && (
                        <button
                          onClick={() => {
                            setModalSubject(currentSubject);
                            setShowRequestModal(true);
                          }}
                          className="btn btn-primary btn-sm"
                        >
                          <HelpCircle size={15} /> Request Notes for a Lecture Date
                        </button>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {Object.keys(activeSubjectMaterials.classNotes).map((dateKey) => {
                        const notesOnDate = activeSubjectMaterials.classNotes[dateKey] || [];
                        return (
                          <div key={dateKey} className="card" style={{ padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                            {/* Date Folder Header */}
                            <div
                              onClick={() => navigateTo(['CSE', 'CSE Study Materials', currentSubject, 'Class Notes', dateKey])}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                cursor: 'pointer',
                                paddingBottom: '0.75rem',
                                borderBottom: '1px solid #f1f5f9',
                                marginBottom: '0.75rem',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <Calendar size={18} color="#4338ca" />
                                </div>
                                <div>
                                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                                    Lecture Date: {dateKey}
                                  </h3>
                                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                    Folder contains {notesOnDate.length} {notesOnDate.length === 1 ? 'file' : 'files'}
                                  </span>
                                </div>
                              </div>
                              <span className="badge badge-student" style={{ fontSize: '0.72rem' }}>
                                View Date &rarr;
                              </span>
                            </div>

                            {/* Files grouped on this date */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                              {notesOnDate.map((n) => (
                                <NoteItemRow key={n._id} note={n} onPreview={setPreviewNote} token={token} />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 5: Inside a Specific Date Folder (e.g. 02-11-2026)
                 ------------------------------------------------------------------ */}
              {currentLevel === 5 && currentSubFolder === 'Class Notes' && (
                <div>
                  <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <span className="badge badge-student" style={{ marginBottom: '0.25rem' }}>
                        {currentSubject} &bull; Class Notes
                      </span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                        <Calendar size={22} color="#4f46e5" />
                        Lecture Date: {currentDateFolder}
                      </h2>
                      <p style={{ fontSize: '0.825rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
                        All class notes uploaded by section classmates for {currentDateFolder}.
                      </p>
                    </div>

                    <button
                      onClick={navigateBack}
                      className="btn btn-secondary btn-sm"
                      style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <ArrowLeft size={14} /> Back to Class Notes
                    </button>
                  </div>

                  {(!activeSubjectMaterials.classNotes[currentDateFolder] || activeSubjectMaterials.classNotes[currentDateFolder].length === 0) ? (
                    <div className="card" style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                      No notes found for date {currentDateFolder}.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {activeSubjectMaterials.classNotes[currentDateFolder].map((n) => (
                        <NoteItemRow key={n._id} note={n} onPreview={setPreviewNote} token={token} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 6: Inside Other Study Materials Folder
                  Clean list of reference PDFs, PPTs, questions, lab materials
                 ------------------------------------------------------------------ */}
              {currentLevel === 4 && currentSubFolder === 'Other Study Materials' && (
                <div>
                  <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <span className="badge badge-student" style={{ marginBottom: '0.25rem' }}>
                        {currentSubject}
                      </span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Other Study Materials
                      </h2>
                      <p style={{ fontSize: '0.825rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
                        Reference textbooks, subject PPTs, important questions, previous papers, and lab manuals.
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setModalSubject(currentSubject);
                        setShowMaterialModal(true);
                      }}
                      className="btn btn-primary btn-sm"
                      style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <UploadCloud size={15} />
                      <span>Upload Study Material</span>
                    </button>
                  </div>

                  {(!activeSubjectMaterials.otherMaterials || activeSubjectMaterials.otherMaterials.length === 0) ? (
                    <div className="card" style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1' }}>
                      <FileText size={36} color="#94a3b8" style={{ margin: '0 auto 0.75rem auto' }} />
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                        No Other Study Materials for {currentSubject}
                      </h3>
                      <p style={{ color: '#64748b', fontSize: '0.85rem', maxWidth: '440px', margin: '0 auto 1.25rem auto' }}>
                        Share reference textbooks, presentation slides, important questions, or lab manuals with your section.
                      </p>
                      <button
                        onClick={() => {
                          setModalSubject(currentSubject);
                          setShowMaterialModal(true);
                        }}
                        className="btn btn-primary btn-sm"
                      >
                        <UploadCloud size={15} /> Upload First Study Material
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {activeSubjectMaterials.otherMaterials.map((n) => (
                        <NoteItemRow key={n._id} note={n} onPreview={setPreviewNote} token={token} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 7: Syllabus Directory (All Subjects Syllabus Overview)
                 ------------------------------------------------------------------ */}
              {currentLevel === 2 && currentCategory === 'Syllabus' && (
                <div>
                  <div style={{ marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span className="badge badge-success">Department-Wide</span>
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Common across CSE 1 &ndash; CSE 4</span>
                    </div>
                    <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                      Official Course Syllabus Directory
                    </h2>
                    <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
                      Each subject has exactly one official syllabus accessible to all sections. Duplicate uploads are prevented.
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {directoryData.allSubjects.map((subj) => {
                      const syl = directoryData.syllabuses[subj];

                      return (
                        <div
                          key={subj}
                          className="card"
                          style={{
                            padding: '1.25rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '1rem',
                            border: '1px solid #e2e8f0',
                            backgroundColor: syl ? '#ffffff' : '#f8fafc',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                            <div
                              style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '8px',
                                backgroundColor: syl ? '#fee2e2' : '#f1f5f9',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <FileText size={20} color={syl ? '#ef4444' : '#94a3b8'} />
                            </div>

                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                                  {subj}
                                </h3>
                                {syl ? (
                                  <span
                                    style={{
                                      backgroundColor: '#d1fae5',
                                      color: '#065f46',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      padding: '1px 8px',
                                      borderRadius: '10px',
                                    }}
                                  >
                                    1 syllabus
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>No syllabus</span>
                                )}
                              </div>

                              {syl ? (
                                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.25rem' }}>
                                  Uploaded by <strong>{syl.uploaderName}</strong> ({syl.section || 'CSE'}) on {new Date(syl.createdAt).toLocaleDateString()} &bull; File: <code>{syl.originalFileName}</code>
                                </div>
                              ) : (
                                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                                  Syllabus not yet uploaded for this subject
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            {syl ? (
                              <>
                                <button
                                  onClick={() => setPreviewNote(syl)}
                                  className="btn btn-secondary btn-sm"
                                  title="Preview Syllabus"
                                >
                                  <Eye size={14} /> Preview
                                </button>
                                <a
                                  href={`/api/syllabus/${syl._id}/download?token=${token}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-primary btn-sm"
                                  title="Download Syllabus"
                                >
                                  <Download size={14} /> Download
                                </a>
                              </>
                            ) : (
                              <button
                                onClick={() => {
                                  setModalSubject(subj);
                                  setShowSyllabusModal(true);
                                }}
                                className="btn btn-secondary btn-sm"
                              >
                                <UploadCloud size={14} /> Upload Syllabus
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------------
                  VIEW 8: Inside a Specific Syllabus Subject
                 ------------------------------------------------------------------ */}
              {currentLevel === 3 && currentCategory === 'Syllabus' && (
                <div>
                  <div style={{ marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span className="badge badge-success">Official Syllabus</span>
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Common Department Document</span>
                    </div>
                    <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                      {currentSubject} Syllabus
                    </h2>
                  </div>

                  {activeSyllabus ? (
                    <div
                      className="card"
                      style={{
                        padding: '1.75rem',
                        border: '1.5px solid #a7f3d0',
                        backgroundColor: '#f0fdf4',
                        borderRadius: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <div
                            style={{
                              width: '48px',
                              height: '48px',
                              borderRadius: '10px',
                              backgroundColor: '#fee2e2',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <FileText size={26} color="#ef4444" />
                          </div>

                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                                {activeSyllabus.originalFileName}
                              </h3>
                              <span
                                style={{
                                  backgroundColor: '#d1fae5',
                                  color: '#065f46',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                }}
                              >
                                1 syllabus
                              </span>
                            </div>

                            <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                              <div>
                                <span style={{ color: '#64748b' }}>Uploaded By: </span>
                                <strong>{activeSyllabus.uploaderName}</strong>
                                {activeSyllabus.rollNumber && <span> (Roll: {activeSyllabus.rollNumber})</span>}
                              </div>
                              <div>
                                <span style={{ color: '#64748b' }}>Section: </span>
                                <span className="badge badge-student" style={{ padding: '1px 6px', fontSize: '0.72rem' }}>
                                  {activeSyllabus.section || 'CSE'}
                                </span>
                              </div>
                              <div>
                                <span style={{ color: '#64748b' }}>Upload Date: </span>
                                <strong>{new Date(activeSyllabus.createdAt).toLocaleDateString()}</strong>
                              </div>
                              {activeSyllabus.description && (
                                <p style={{ marginTop: '0.5rem', color: '#475569', fontStyle: 'italic', fontSize: '0.825rem' }}>
                                  "{activeSyllabus.description}"
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.65rem' }}>
                          <button
                            onClick={() => setPreviewNote(activeSyllabus)}
                            className="btn btn-secondary"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                          >
                            <Eye size={16} /> Preview
                          </button>
                          <a
                            href={`/api/syllabus/${activeSyllabus._id}/download?token=${token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                          >
                            <Download size={16} /> Download Syllabus
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="card" style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#f8fafc' }}>
                      <FileText size={36} color="#94a3b8" style={{ margin: '0 auto 0.75rem auto' }} />
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                        No Syllabus Uploaded for {currentSubject}
                      </h3>
                      <p style={{ color: '#64748b', fontSize: '0.85rem', maxWidth: '420px', margin: '0 auto 1.25rem auto' }}>
                        Be the first to upload the official syllabus for this subject. Once uploaded, it will be accessible to all four CSE sections.
                      </p>
                      <button
                        onClick={() => {
                          setModalSubject(currentSubject);
                          setShowSyllabusModal(true);
                        }}
                        className="btn btn-primary btn-sm"
                      >
                        <UploadCloud size={16} /> Upload {currentSubject} Syllabus
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* File In-App Preview Modal */}
      {previewNote && (
        <FilePreviewModal note={previewNote} onClose={() => setPreviewNote(null)} />
      )}

      {/* Upload Syllabus Modal */}
      {showSyllabusModal && (
        <UploadSyllabusModal
          initialSubject={modalSubject}
          availableSubjects={directoryData.allSubjects}
          onClose={() => setShowSyllabusModal(false)}
          onSuccess={() => {
            fetchDirectory();
          }}
        />
      )}

      {/* Upload Other Study Material Modal */}
      {showMaterialModal && (
        <UploadStudyMaterialModal
          initialSubject={modalSubject}
          availableSubjects={directoryData.allSubjects}
          onClose={() => setShowMaterialModal(false)}
          onSuccess={() => {
            fetchDirectory();
          }}
        />
      )}

      {/* Request Notes Modal */}
      {showRequestModal && (
        <RequestNotesModal
          initialSubject={modalSubject}
          onClose={() => setShowRequestModal(false)}
          onRequestCreated={() => {
            fetchDirectory();
          }}
        />
      )}
    </div>
  );
};

// Sub-component for individual note / class notes collection row
const NoteItemRow = ({ note, onPreview, token }) => {
  const isFaculty = note.isTeacherMaterial;

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfMessage, setPdfMessage] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [showOriginalsModal, setShowOriginalsModal] = useState(false);

  const filesCount = (note.files && note.files.length > 0) ? note.files.length : 1;

  const uploadDateStr = note.createdAt
    ? new Date(note.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'N/A';

  const classDateStr = note.classDate
    ? new Date(note.classDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

  // Option 1: Download Original Files
  const handleDownloadOriginals = () => {
    if (filesCount > 1) {
      setShowOriginalsModal(true);
    } else {
      window.open(`/api/notes/${note._id}/download?token=${token}`, '_blank');
    }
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

      // Filename format: Subject_DD-MM-YYYY.pdf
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
      console.error('PDF download error:', err);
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
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.9rem 1.1rem',
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
        transition: 'all 0.15s ease',
        flexWrap: 'wrap',
        gap: '0.85rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '240px' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            backgroundColor: isFaculty ? '#fef3c7' : '#e0e7ff',
            color: isFaculty ? '#b45309' : '#4338ca',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {isFaculty ? <Award size={20} /> : <FileText size={20} />}
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <h4 style={{ fontSize: '0.98rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
              {note.title}
            </h4>

            {/* Number of files badge */}
            <span
              style={{
                backgroundColor: filesCount > 1 ? '#dcfce7' : '#f1f5f9',
                color: filesCount > 1 ? '#15803d' : '#64748b',
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '10px',
              }}
            >
              {filesCount} {filesCount === 1 ? 'file' : 'files / pages'}
            </span>

            {note.materialType && note.materialType !== 'Class Notes' && (
              <span
                style={{
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  padding: '1px 6px',
                  borderRadius: '4px',
                }}
              >
                {note.materialType}
              </span>
            )}

            {isFaculty ? (
              <span className="badge badge-teacher" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                Faculty
              </span>
            ) : (
              note.section && (
                <span
                  style={{
                    backgroundColor: '#e0e7ff',
                    color: '#4338ca',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {note.section}
                </span>
              )
            )}
          </div>

          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.25rem' }}>
            {note.subject && <span>Subject: <strong style={{ color: '#334155' }}>{note.subject}</strong> &bull; </span>}
            {note.topic && <span>Topic: <strong style={{ color: '#334155' }}>{note.topic}</strong> &bull; </span>}
            <span>Uploaded by <strong>{note.uploaderName}</strong> {note.rollNumber ? `(${note.rollNumber})` : ''} &bull; </span>
            {classDateStr && <span>Class Date: <strong>{classDateStr}</strong> &bull; </span>}
            <span>Uploaded: {uploadDateStr}</span>
          </div>

          {note.description && (
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: '#64748b' }}>
              {note.description}
            </p>
          )}

          {pdfError && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#b91c1c', fontSize: '0.72rem', marginTop: '0.3rem' }}>
              <AlertCircle size={12} />
              <span>{pdfError}</span>
            </div>
          )}
        </div>
      </div>

      {/* 3 Download / View Action Buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
        {/* 1. View Notes */}
        <button
          onClick={() => onPreview(note)}
          className="btn btn-secondary btn-sm"
          title="Preview notes documents / images"
          style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
        >
          <Eye size={14} />
          <span>View Notes</span>
        </button>

        {/* 2. Download Original Files */}
        <button
          onClick={handleDownloadOriginals}
          className="btn btn-secondary btn-sm"
          title="Download original uncompressed files"
          style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
        >
          <Download size={14} />
          <span>Original Files {filesCount > 1 ? `(${filesCount})` : ''}</span>
        </button>

        {/* 3. Download as PDF */}
        <button
          onClick={handleDownloadPdf}
          disabled={downloadingPdf}
          className="btn btn-primary btn-sm"
          title="Combine all handwritten note images into a single formatted PDF"
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
        >
          {downloadingPdf ? (
            <>
              <RefreshCw size={13} className="spin" />
              <span>{pdfMessage || 'Preparing PDF...'}</span>
            </>
          ) : (
            <>
              <FileText size={14} />
              <span>Download as PDF</span>
            </>
          )}
        </button>
      </div>

      {showOriginalsModal && (
        <OriginalFilesModal
          note={note}
          token={token}
          onClose={() => setShowOriginalsModal(false)}
        />
      )}
    </div>
  );
};

export default OrganizeNotes;
