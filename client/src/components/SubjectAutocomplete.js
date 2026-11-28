import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Plus, Check, ChevronDown, X, Sparkles } from 'lucide-react';
import api from '../services/api';

const SubjectAutocomplete = ({
  value = '',
  onChange,
  placeholder = 'Enter or search subject name (e.g. Machine Learning, Cloud Computing)...',
  required = true,
  disabled = false,
  department = 'CSE',
  id = 'subject-autocomplete-input',
}) => {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState(value || '');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Sync internal input value if external value prop changes
  useEffect(() => {
    setInputValue(value || '');
  }, [value]);

  // Fetch active subjects from MongoDB on mount
  useEffect(() => {
    let isMounted = true;
    const fetchSubjects = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/subjects?department=${encodeURIComponent(department)}`);
        if (isMounted && res.data?.data) {
          const list = res.data.data.map((s) => s.subjectName);
          setSubjects(list);
        }
      } catch (err) {
        console.error('Failed to fetch subjects list:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchSubjects();
    return () => {
      isMounted = false;
    };
  }, [department]);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleInputChange = (e) => {
    const text = e.target.value;
    setInputValue(text);
    setIsOpen(true);
    if (onChange) {
      onChange(text);
    }
  };

  const handleSelectSubject = (selected) => {
    setInputValue(selected);
    setIsOpen(false);
    if (onChange) {
      onChange(selected);
    }
  };

  const handleAddNewSubject = async (newSubjectName) => {
    const cleanName = newSubjectName.trim().replace(/\s+/g, ' ');
    if (!cleanName) return;

    // Add to local state immediately
    if (!subjects.some((s) => s.toLowerCase() === cleanName.toLowerCase())) {
      setSubjects((prev) => [...prev, cleanName].sort((a, b) => a.localeCompare(b)));
    }

    setInputValue(cleanName);
    setIsOpen(false);
    if (onChange) {
      onChange(cleanName);
    }

    // Persist to MongoDB in background
    try {
      await api.post('/subjects', {
        subjectName: cleanName,
        department,
      });
    } catch (err) {
      console.warn('Background subject registration note:', err?.response?.data?.message || err.message);
    }
  };

  const query = (inputValue || '').trim().toLowerCase();

  // Filter existing subjects matching the typed input
  const matchingSubjects = subjects.filter((s) =>
    s.toLowerCase().includes(query)
  );

  // Exact match check (case-insensitive)
  const hasExactMatch = subjects.some(
    (s) => s.toLowerCase() === query
  );

  const canAddNew = query.length >= 2 && !hasExactMatch;

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          id={id}
          type="text"
          className="form-input"
          placeholder={placeholder}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          required={required}
          disabled={disabled}
          autoComplete="off"
          style={{
            paddingRight: '2.5rem',
            fontWeight: 500,
          }}
        />

        <div
          style={{
            position: 'absolute',
            right: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            color: '#94a3b8',
            pointerEvents: 'none',
          }}
        >
          {loading ? (
            <span style={{ fontSize: '0.7rem' }}>...</span>
          ) : (
            <ChevronDown size={16} />
          )}
        </div>
      </div>

      {/* Autocomplete Suggestions Dropdown */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            maxHeight: '260px',
            overflowY: 'auto',
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            zIndex: 1400,
            padding: '0.35rem',
          }}
        >
          {/* Header notice */}
          <div
            style={{
              padding: '0.35rem 0.6rem',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              borderBottom: '1px solid #f1f5f9',
              marginBottom: '0.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>{matchingSubjects.length > 0 ? 'Suggested Subjects' : 'Subjects'}</span>
            <span style={{ fontWeight: 500, textTransform: 'none', color: '#94a3b8' }}>
              Type any subject name
            </span>
          </div>

          {/* List of matching existing subjects */}
          {matchingSubjects.map((subj) => {
            const isSelected = subj.toLowerCase() === query;
            return (
              <div
                key={subj}
                onClick={() => handleSelectSubject(subj)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  backgroundColor: isSelected ? '#eef2ff' : 'transparent',
                  color: isSelected ? '#4338ca' : '#1e293b',
                  fontSize: '0.85rem',
                  fontWeight: isSelected ? 700 : 500,
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <BookOpen size={15} color={isSelected ? '#4f46e5' : '#64748b'} />
                  <span>{subj}</span>
                </div>
                {isSelected && <Check size={14} color="#4f46e5" />}
              </div>
            );
          })}

          {/* Option to ADD a completely new subject if not already in list */}
          {canAddNew && (
            <div
              onClick={() => handleAddNewSubject(inputValue)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.65rem 0.75rem',
                marginTop: matchingSubjects.length > 0 ? '0.25rem' : '0',
                borderTop: matchingSubjects.length > 0 ? '1px dashed #e2e8f0' : 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                backgroundColor: '#f0fdf4',
                color: '#15803d',
                fontSize: '0.85rem',
                fontWeight: 700,
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#dcfce7';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f0fdf4';
              }}
            >
              <div
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Plus size={14} />
              </div>
              <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Add "<strong>{inputValue.trim()}</strong>" as a new subject
              </div>
            </div>
          )}

          {matchingSubjects.length === 0 && !canAddNew && (
            <div
              style={{
                padding: '0.75rem',
                textAlign: 'center',
                color: '#94a3b8',
                fontSize: '0.8rem',
              }}
            >
              Type at least 2 characters to search or add a subject.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SubjectAutocomplete;
