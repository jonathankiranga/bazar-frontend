import { useState, useEffect } from 'react';
import { getStudentBalances } from '../utils/api';

export default function StudentBalancesPage({ user }) {
  const schoolId = user?.school_id;
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('Term 1');
  const [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [unpaidFilter, setUnpaidFilter] = useState('all');

  useEffect(() => {
    if (!schoolId) return;
    setLoading(true);
    getStudentBalances(schoolId, term, year, undefined, statusFilter).then(d => setBalances(d.students || [])).catch(console.error).finally(() => setLoading(false));
  }, [schoolId, term, year, statusFilter]);

  const filtered = balances.filter(b => {
    const matchesSearch = !search || b.full_name?.toLowerCase().includes(search.toLowerCase()) || String(b.student_id).includes(search);
    const percent = Number(b.unpaid_percentage || 0);
    const matchesUnpaid = unpaidFilter === 'all' ||
      (unpaidFilter === '0' && percent === 0) ||
      (unpaidFilter === '1-25' && percent > 0 && percent <= 25) ||
      (unpaidFilter === '26-50' && percent > 25 && percent <= 50) ||
      (unpaidFilter === '51-75' && percent > 50 && percent <= 75) ||
      (unpaidFilter === '76-99' && percent > 75 && percent < 100) ||
      (unpaidFilter === '100' && percent >= 100);
    return matchesSearch && matchesUnpaid;
  });

  return (
    <div className="page">
      <h2>Student Balances</h2>
      <div className="filters">
        <select value={term} onChange={e => setTerm(e.target.value)}>
          <option value="Term 1">Term 1</option>
          <option value="Term 2">Term 2</option>
          <option value="Term 3">Term 3</option>
        </select>
        <select value={year} onChange={e => setYear(parseInt(e.target.value))}>
          {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="Active">Active only</option>
          <option value="Graduated">Graduated only</option>
          <option value="all">All students</option>
        </select>
        <select value={unpaidFilter} onChange={e => setUnpaidFilter(e.target.value)}>
          <option value="all">All unpaid percentages</option>
          <option value="0">0% unpaid (Paid)</option>
          <option value="1-25">1–25% unpaid</option>
          <option value="26-50">26–50% unpaid</option>
          <option value="51-75">51–75% unpaid</option>
          <option value="76-99">76–99% unpaid</option>
          <option value="100">100% unpaid</option>
        </select>
        <input type="text" placeholder="Search student…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      {loading ? <p>Loading…</p> : (
        <table className="table">
          <thead>
            <tr><th>ID</th><th>NEMIS</th><th>Name</th><th>Class</th><th>Due (KSh)</th><th>Paid (KSh)</th><th>Balance (KSh)</th><th>Unpaid %</th><th>Status</th></tr>
          </thead>
          <tbody>
            {filtered.map(b => (
              <tr key={b.student_id}>
                <td>{b.student_id}</td>
                <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.nemis_number || '—'}</td>
                <td>
                  {b.full_name}
                  {b.enrollment_status === 'Graduated' && (
                    <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 4, backgroundColor: '#E0E0E0', color: '#666', fontWeight: 600 }}>Graduated</span>
                  )}
                </td>
                <td>{b.class_name || '-'}</td>
                <td>{b.total_due?.toLocaleString()}</td>
                <td>{b.total_paid?.toLocaleString()}</td>
                <td style={{ color: b.balance > 0 ? '#d32f2f' : '#2e7d32', fontWeight: 600 }}>
                  {b.balance?.toLocaleString()}
                </td>
                <td>{b.payment_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
