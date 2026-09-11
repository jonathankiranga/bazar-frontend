import { useState, useEffect, useMemo } from 'react';
import { getStudentBalances, getClasses } from '../utils/api';

export default function StudentSelector({ 
  schoolId, 
  onSelect, 
  initialClassId = '',
  initialTerm,
  initialYear
}) {
  const defaultTerm = `Term ${Math.ceil((new Date().getMonth() + 1) / 4)}`;
  const defaultYear = new Date().getFullYear();

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [classFilter, setClassFilter] = useState(initialClassId);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentTerm, setCurrentTerm] = useState(initialTerm || defaultTerm);
  const [currentYear, setCurrentYear] = useState(initialYear || defaultYear);
  const [statusFilter, setStatusFilter] = useState('Active');

  // Load classes on mount
  useEffect(() => {
    if (!schoolId) return;
    getClasses(schoolId)
      .then(r => setClasses(r.classes || []))
      .catch(err => console.error('Failed to load classes:', err));
  }, [schoolId]);

  // Load students when filters change
  const loadStudents = async () => {
    if (!schoolId) {
      setLoadError('No school linked to this account. Contact your administrator.');
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const r = await getStudentBalances(schoolId, currentTerm, currentYear, classFilter || undefined, statusFilter);
      setStudents(r.students || []);
      if ((r.students || []).length === 0) {
        setLoadError(`No active students found for ${currentTerm} ${currentYear}. Make sure students are enrolled and the correct term/year is selected.`);
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to load students';
      const status = err.response?.status;
      if (status === 401) {
        setLoadError('Session expired. Please log out and log in again.');
      } else if (status === 403) {
        setLoadError('Access denied. Your account may not be linked to a school.');
      } else {
        setLoadError(`Error loading students: ${msg}`);
      }
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadStudents(); }, [schoolId, currentTerm, currentYear, classFilter, statusFilter]);

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    const q = searchQuery.toLowerCase();
    return students.filter(s =>
      s.full_name.toLowerCase().includes(q) ||
      s.student_id.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const formatCurrency = (val) => (val || 0).toLocaleString();

  return (
    <div className="page">
      <h2>Select Student</h2>

      {/* Filters */}
      <div className="filter-bar">
        <select value={currentTerm} onChange={e => setCurrentTerm(e.target.value)} className="select-sm">
          <option value="Term 1">Term 1</option>
          <option value="Term 2">Term 2</option>
          <option value="Term 3">Term 3</option>
        </select>
        <select value={currentYear} onChange={e => setCurrentYear(parseInt(e.target.value))} className="select-sm">
          {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={classFilter} onChange={e => setClassFilter(e.target.value)} className="select-sm">
          <option value="">All Classes</option>
          {classes.map(c => <option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="select-sm">
          <option value="Active">Active only</option>
          <option value="Graduated">Graduated only</option>
          <option value="all">All students</option>
        </select>
        <input
          type="text"
          placeholder="Search student name..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="search-input"
        />
      </div>

      {/* Error message */}
      {loadError && !loading && (
        <div style={{ margin: '12px 0', padding: '10px 14px', backgroundColor: '#FFF3E0', color: '#E65100', borderRadius: 8, fontSize: 13, border: '1px solid #FFE0B2' }}>
          {loadError}
          {!schoolId && (
            <div style={{ marginTop: 6, fontSize: 12, color: '#888' }}>
              School ID: {String(schoolId)} — try logging out and back in.
            </div>
          )}
        </div>
      )}

      {/* Student Table */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Class</th>
              <th>Student</th>
              <th>Due</th>
              <th>Paid</th>
              <th>Balance</th>
              <th style={{ width: 80 }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center">Loading...</td></tr>
            ) : filteredStudents.length === 0 && !loadError ? (
              <tr><td colSpan={6} className="text-center" style={{ color: '#999' }}>No students found</td></tr>
            ) : (
              filteredStudents.map(s => {
                const isGraduated = s.enrollment_status === 'Graduated';
                const hasBalance = s.balance > 0;
                const selectable = !isGraduated || hasBalance;
                return (
                <tr key={s.student_id}
                  onClick={() => selectable && onSelect(s)}
                  style={{ cursor: selectable ? 'pointer' : 'default', opacity: selectable ? 1 : 0.5 }}>
                  <td>{s.class_name || '-'}</td>
                  <td className="student-name">
                    {s.full_name}
                    {s.nemis_number && <div style={{ fontSize: 10, color: '#aaa', fontFamily: 'monospace' }}>NEMIS: {s.nemis_number}</div>}
                    {isGraduated && (
                      <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 4, backgroundColor: '#E0E0E0', color: '#666', fontWeight: 600 }}>
                        Graduated
                      </span>
                    )}
                  </td>
                  <td className="currency">KSh {formatCurrency(s.total_due)}</td>
                  <td className="currency paid">KSh {formatCurrency(s.total_paid)}</td>
                  <td className="currency balance">{s.balance > 0 ? 'KSh ' + formatCurrency(s.balance) : 'Cleared'}</td>
                  <td className="action-btn">Select</td>
                </tr>
              );})
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
