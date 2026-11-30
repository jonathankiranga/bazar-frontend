import { useState, useEffect } from 'react';
import { getParentSubscriptions, paySelectedSubscriptions, createNoPhoneParent } from '../utils/api';

export default function ParentSubscriptionsPage({ user }) {
  const schoolId = user?.school_id;
  const [term, setTerm] = useState('Term 1');
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState({});
  const [schoolPhone, setSchoolPhone] = useState(user?.phone || '');
  const [paying, setPaying] = useState(false);
  const [msg, setMsg] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentNationalId, setParentNationalId] = useState('');
  const [studentIds, setStudentIds] = useState([]);
  const [savingParent, setSavingParent] = useState(false);

  const load = () => {
    if (!schoolId) return;
    setLoading(true);
    getParentSubscriptions(schoolId, term, year)
      .then(d => { setData(d); setSelected({}); })
      .catch(err => setMsg(err.response?.data?.error || err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [schoolId, term, year]);

  const toggle = (accountId) => setSelected(current => ({ ...current, [accountId]: !current[accountId] }));
  const unpaidParents = data?.parents?.filter(parent => !parent.is_active) || [];
  const selectedParents = unpaidParents.filter(parent => selected[parent.parent_account_id]);
  const selectedTotal = selectedParents.reduce((sum, parent) => sum + Number(parent.amount_due || 0), 0);

  const handlePay = async () => {
    if (!selectedParents.length) {
      setMsg('Select at least one unpaid parent.');
      return;
    }
    if (!schoolPhone.trim()) {
      setMsg('Enter the school office M-Pesa phone number that will pay for these subscriptions.');
      return;
    }
    const parentLabel = selectedParents.length === 1 ? selectedParents[0].parent_name : selectedParents.length + ' parents';
    if (!window.confirm(`Send one M-Pesa STK prompt to school office phone ${schoolPhone} for ${parentLabel}, total KSh ${selectedTotal.toLocaleString()}?`)) return;

    setPaying(true);
    setMsg('');
    try {
      const result = await paySelectedSubscriptions({
        school_id: schoolId,
        term,
        year,
        parent_account_ids: selectedParents.map(parent => parent.parent_account_id),
        school_phone: schoolPhone.trim(),
        recorded_by: user?.email || 'BAZAR'
      });
      setMsg(result.message || (result.status === 'pending'
        ? `M-Pesa prompt sent to the school office. Reference: ${result.transaction_reference}. Subscriptions activate after payment confirmation.`
        : 'Subscription payment processed.'));
      if (result.status === 'completed') load();
    } catch (err) {
      setMsg(`Payment failed: ${err.response?.data?.error || err.message}`);
    } finally {
      setPaying(false);
    }
  };

  const handleCreateParent = async (event) => {
    event.preventDefault();
    if (!parentName.trim() || !/^\\d{5,20}$/.test(parentNationalId.replace(/[\\s-]/g, '')) || !studentIds.length) {
      setMsg('Enter the parent name, a valid National ID number, and select at least one learner.');
      return;
    }
    setSavingParent(true);
    setMsg('');
    try {
      await createNoPhoneParent({ parent_name: parentName.trim(), parent_national_id: parentNationalId.replace(/[\\s-]/g, ''), student_ids: studentIds });
      setParentName('');
      setParentNationalId('');
      setStudentIds([]);
      setMsg('Parent record created and linked to the selected learner(s). No phone number is required.');
      load();
    } catch (err) {
      setMsg(`Could not create parent: ${err.response?.data?.error || err.message}`);
    } finally {
      setSavingParent(false);
    }
  };

  const selectAllUnpaid = () => {
    const next = {};
    unpaidParents.forEach(parent => { next[parent.parent_account_id] = true; });
    setSelected(next);
  };

  return (
    <div className="page">
      <h2>Parent Subscriptions</h2>
      <div className="filters">
        <select value={term} onChange={e => setTerm(e.target.value)}>
          <option value="Term 1">Term 1</option>
          <option value="Term 2">Term 2</option>
          <option value="Term 3">Term 3</option>
        </select>
        <select value={year} onChange={e => setYear(parseInt(e.target.value, 10))}>
          {[2024, 2025, 2026, 2027, 2028].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {msg && <div className="form-msg">{msg}</div>}

      <section className="card" style={{ margin: '16px 0', padding: 16 }}>
        <h3>Register a parent without a phone</h3>
        <p style={{ color: '#666', fontSize: 13 }}>Register the parent using their National ID number, then link one or more learners. A phone number is not required; the school office can pay the subscription.</p>
        <form onSubmit={handleCreateParent}>
          <div className="filters" style={{ alignItems: 'end' }}>
            <label style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 6 }}>
              Parent / guardian name
              <input value={parentName} onChange={e => setParentName(e.target.value)} maxLength={100} required placeholder="Enter parent name" />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 6 }}>
              Parent National ID number
              <input value={parentNationalId} onChange={e => setParentNationalId(e.target.value)} inputMode="numeric" pattern="[0-9 ]{5,24}" maxLength={24} required placeholder="Enter National ID number" />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', flex: 2, gap: 6 }}>
              Link learner(s)
              <select multiple value={studentIds} onChange={e => setStudentIds(Array.from(e.target.selectedOptions, option => option.value))} size={Math.min(6, Math.max(3, data?.available_students?.length || 3))} required>
                {(data?.available_students || []).map(student => (
                  <option key={student.student_id} value={student.student_id}>{student.full_name} · {student.class_name || 'No class'} · {student.student_id}</option>
                ))}
              </select>
            </label>
            <button className="btn-small" type="submit" disabled={savingParent || !data?.available_students?.length}>
              {savingParent ? 'Saving…' : 'Create parent record'}
            </button>
          </div>
          <p style={{ color: '#777', fontSize: 12, marginTop: 6 }}>Use Ctrl (Windows) while clicking to select more than one learner.</p>
        </form>
      </section>

      {loading ? <p>Loading subscriptions…</p> : data && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card"><span className="kpi-value">{data.summary?.total_parents ?? 0}</span><span className="kpi-label">Total Parents</span></div>
            <div className="kpi-card"><span className="kpi-value">{data.summary?.active ?? 0}</span><span className="kpi-label">Active</span></div>
            <div className="kpi-card"><span className="kpi-value">{data.summary?.cashback_candidates ?? 0}</span><span className="kpi-label">Fees Paid, No Premium</span></div>
            <div className="kpi-card"><span className="kpi-value">KSh {(data.summary?.total_outstanding ?? 0).toLocaleString()}</span><span className="kpi-label">Outstanding</span></div>
          </div>

          <div className="filters" style={{ margin: '14px 0', alignItems: 'center' }}>
            <button className="btn-small btn-secondary" type="button" onClick={selectAllUnpaid} disabled={!unpaidParents.length}>Select all unpaid</button>
            <button className="btn-small btn-secondary" type="button" onClick={() => setSelected({})}>Clear selection</button>
            <span>{selectedParents.length} selected · KSh {selectedTotal.toLocaleString()}</span>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Pay</th><th>Parent</th><th>Phone</th><th>Children</th><th>Count</th><th>Status</th><th>Fees Paid?</th><th>Due (KSh)</th></tr>
              </thead>
              <tbody>
                {data.parents?.map(parent => (
                  <tr key={parent.parent_account_id} className={parent.cashback_candidate ? 'cashback-row' : (!parent.is_active ? 'unpaid-row' : '')}>
                    <td>
                      {!parent.is_active && (
                        <input type="checkbox" checked={!!selected[parent.parent_account_id]} onChange={() => toggle(parent.parent_account_id)} />
                      )}
                    </td>
                    <td>{parent.parent_name}</td>
                    <td>{parent.has_phone ? parent.parent_phone : 'No phone registered'}</td>
                    <td>{parent.children_names}</td>
                    <td>{parent.child_count}</td>
                    <td>
                      {parent.is_active
                        ? <span style={{ color: '#2e7d32', fontWeight: 600 }}>Active</span>
                        : <span style={{ color: '#d32f2f', fontWeight: 600 }}>Unpaid</span>}
                      {parent.cashback_candidate && <span style={{ display: 'inline-block', marginLeft: 6, background: '#FFF8E1', color: '#E65100', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 99 }}>Cashback</span>}
                    </td>
                    <td>{parent.fees_paid ? '✓ Paid' : '—'}</td>
                    <td>{Number(parent.amount_due || 0).toLocaleString()}</td>
                  </tr>
                ))}
                {!data.parents?.length && <tr><td colSpan="8" className="text-center">No linked parents found for active learners.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="filters" style={{ marginTop: 16, alignItems: 'end', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', flex: 1, fontSize: 14 }}>
              School office M-Pesa phone
              <input type="tel" value={schoolPhone} onChange={e => setSchoolPhone(e.target.value)} placeholder="Phone receiving the STK prompt" style={{ marginTop: 6, padding: '8px 10px', fontSize: 14 }} />
            </label>
            <button className="btn-small btn-danger" style={{ padding: '8px 18px', fontSize: 14 }} disabled={paying || !selectedParents.length || !schoolPhone.trim()} onClick={handlePay}>
              {paying ? 'Sending M-Pesa…' : `Pay selected subscriptions (KSh ${selectedTotal.toLocaleString()})`}
            </button>
          </div>
          <p style={{ marginTop: 8, color: '#555', fontSize: 13 }}>
            One STK prompt is sent to the school office phone for the selected parents. The callback allocates the confirmed payment to each parent account, including accounts without a phone number.
          </p>
        </>
      )}
    </div>
  );
}
