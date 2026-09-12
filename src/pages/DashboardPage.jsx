import { useState, useEffect } from 'react';
import { getDashboard, getReport } from '../utils/api';

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = [2024, 2025, 2026, 2027];
const TERMS = ['Term 1', 'Term 2', 'Term 3'];

export default function DashboardPage({ user }) {
  const schoolId = user?.school_id;
  const [dash, setDash] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('Term 1');
  const [year, setYear] = useState(CURRENT_YEAR);

  useEffect(() => {
    if (!schoolId) return;
    setLoading(true);
    Promise.all([
      getDashboard(schoolId),
      getReport(schoolId, term, year),
    ])
      .then(([d, r]) => { setDash(d); setReport(r); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [schoolId, term, year]);

  return (
    <div className="page">
      <h2>Fee Collection Dashboard</h2>

      {/* Term / Year filter */}
      <div className="filters" style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <select value={term} onChange={e => setTerm(e.target.value)} className="input-field" style={{ flex: 1 }}>
          {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={year} onChange={e => setYear(parseInt(e.target.value))} className="input-field" style={{ flex: 1 }}>
          {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {loading ? <p>Loading…</p> : (
        <>
          {/* KPI cards */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-value">KSh {dash?.total_paid?.toLocaleString() || 0}</span>
              <span className="kpi-label">Total Collected</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-value">{dash?.collection_rate?.toFixed(1) || 0}%</span>
              <span className="kpi-label">Collection Rate</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-value">{dash?.today?.count || 0}</span>
              <span className="kpi-label">Today's Payments</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-value">KSh {dash?.today?.total?.toLocaleString() || 0}</span>
              <span className="kpi-label">Today's Amount</span>
            </div>
          </div>

          {/* Payment method breakdown */}
          <h3>Payment Method Breakdown</h3>
          <div className="method-breakdown">
            {dash?.method_breakdown?.map(m => (
              <div key={m.payment_method} className="method-row">
                <span className="method-name">{m.payment_method}</span>
                <span className="method-count">{m.count} txns</span>
                <span className="method-amount">KSh {m.total?.toLocaleString()}</span>
              </div>
            ))}
          </div>

          {/* Per-class collection */}
          <h3>Per Class Collection</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Class</th>
                <th>Students</th>
                <th>Due (KSh)</th>
                <th>Paid (KSh)</th>
                <th>Balance (KSh)</th>
                <th>Rate</th>
              </tr>
            </thead>
            <tbody>
              {report?.class_report?.map(r => (
                <tr key={r.class_name}>
                  <td>{r.class_name}</td>
                  <td>{r.student_count}</td>
                  <td>{r.total_due?.toLocaleString()}</td>
                  <td>{r.total_paid?.toLocaleString()}</td>
                  <td>{(r.total_due - r.total_paid)?.toLocaleString()}</td>
                  <td>{r.total_due > 0 ? (r.total_paid / r.total_due * 100).toFixed(1) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Daily collections */}
          <h3>Daily Collections (Last 30 Days)</h3>
          <table className="table">
            <thead>
              <tr><th>Date</th><th>Count</th><th>Amount (KSh)</th></tr>
            </thead>
            <tbody>
              {report?.daily_collections?.map(d => (
                <tr key={d.date}>
                  <td>{new Date(d.date).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td>{d.count}</td>
                  <td>{d.total?.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Recent payments */}
          <h3>Recent Payments</h3>
          <div className="recent-list">
            {dash?.recent_payments?.map(p => (
              <div key={p.id} className="recent-row">
                <span className="recent-student">{p.student_name || p.parent_phone}</span>
                <span className="recent-amount">KSh {p.amount}</span>
                <span className="recent-method">{p.payment_method}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
