import React, { useState } from 'react';
import OTPInput from '../components/OTPInput.jsx';
import { requestOtp, verifyOtp, searchSchools } from '../utils/api.js';

export default function LoginPage({ onLogin }) {
  const [step, setStep] = useState('credential');
  const [credential, setCredential] = useState('');
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schools, setSchools] = useState([]);
  const [schoolId, setSchoolId] = useState('');
  const [searchingSchools, setSearchingSchools] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sessionId, setSessionId] = useState('');

  async function handleSchoolSearch() {
    if (schoolQuery.trim().length < 2) { setError('Enter at least two characters of the school name.'); return; }
    setSearchingSchools(true);
    setError('');
    try {
      const data = await searchSchools(schoolQuery.trim());
      setSchools(data.schools || []);
      setSchoolId('');
      if (!(data.schools || []).length) setError('No matching school found. Check the school name and try again.');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to search schools. Please try again.');
    } finally { setSearchingSchools(false); }
  }

  async function handleRequestOtp(e) {
    if (e?.preventDefault) e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const isEmail = credential.includes('@');
      if (!schoolId) throw new Error('Search for and select your school before continuing.');
      const data = await requestOtp(
        isEmail ? undefined : credential,
        isEmail ? credential : undefined,
        'bursar',
        schoolId
      );
      setSessionId(data.session_id);
      setStep('otp');
      setError('');
    } catch (err) {
      console.error('OTP request failed:', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message
      });
      const errorMsg = err.response?.data?.error ||
        (err.response?.status === 404 ? 'User not found' :
          err.response?.status === 400 ? 'Invalid email format' :
            err.message || 'Failed to send OTP. Check your email or phone.');
      setError(errorMsg);
    }
    setLoading(false);
  }

  async function handleVerify(code) {
    setLoading(true);
    setError('');
    try {
      const data = await verifyOtp(sessionId, code, 'bursar');
      if (data.role !== 'bursar') {
        throw new Error('Only a bursar can use Bazar Pay');
      }
      const user = {
        session_id: data.session_id,
        teacher_id: data.teacher_id,
        school_id: data.school_id,
        role: data.role,
        email: credential.includes('@') ? credential : '',
        phone: /^\d+$/.test(credential) ? credential : '',
      };
      sessionStorage.setItem('session_id', data.session_id);
      sessionStorage.setItem('teacher_id', data.teacher_id);
      sessionStorage.setItem('school_id', data.school_id);
      sessionStorage.setItem('role', data.role || 'teacher');
      onLogin(user);
      window.location.hash = '#/dashboard';
    } catch (err) {
      setError(err.message || err.response?.data?.error || 'Invalid or expired code');
    }
    setLoading(false);
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundImage: 'url(https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&q=80)',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0 24px'
    }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 0 }} />

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 400 }}>
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl mb-4" style={{ backgroundColor: '#7B4F9B' }}>
            <span className="text-2xl font-bold text-white">B</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Bazar Pay</h1>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.7)' }}>School Fee Management</p>
        </div>

        <div className="mb-5 px-1 space-y-3 text-center">
          <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.95)' }}>
            Secure school fee collection with M-Pesa integration. Track payments, generate statements, and manage parent subscriptions.
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {['M-Pesa Integration', 'Instant Receipts', 'Parent Portal', 'Real-time Reports'].map(f => (
              <div key={f} className="flex items-center gap-1.5 px-3 py-2 rounded-lg" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
                <span style={{ color: '#81C784' }}>[OK]</span>
                <span style={{ color: 'rgba(255,255,255,0.85)' }}>{f}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-card p-6 shadow-xl">
          {step === 'credential' && (
            <form onSubmit={handleRequestOtp}>
              <label className="block text-sm font-medium mb-1.5" style={{ color: '#555' }}>School</label>
              <div className="flex gap-2 mb-2">
                <input type="text" placeholder="Search school name" value={schoolQuery}
                  onChange={e => { setSchoolQuery(e.target.value); setSchoolId(''); setSchools([]); }}
                  className="input-field" required />
                <button type="button" className="btn-secondary" onClick={handleSchoolSearch} disabled={searchingSchools}>
                  {searchingSchools ? 'Searching…' : 'Search'}
                </button>
              </div>
              {schools.length > 0 && (
                <select value={schoolId} onChange={e => setSchoolId(e.target.value)} className="input-field mb-4" required>
                  <option value="">Select your school</option>
                  {schools.map(s => <option key={s.school_id} value={s.school_id}>{s.school_name}{s.region ? ` — ${s.region}` : ''}</option>)}
                </select>
              )}
              <label className="block text-sm font-medium mb-1.5" style={{ color: '#555' }}>Phone or Email</label>
              <input
                type="text"
                placeholder="254712345678 or you@email.com"
                value={credential}
                onChange={e => setCredential(e.target.value)}
                className="input-field mb-4"
                autoFocus
                autoComplete="email tel"
                required
              />
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? 'Sending OTP...' : 'Continue'}
              </button>
              <p className="text-xs text-center mt-3" style={{ color: '#aaa' }}>
                Select the school where you are registered as bursar. Your membership is verified by the server.
              </p>
            </form>
          )}

          {step === 'otp' && (
            <div>
              <p className="text-sm mb-1 text-center" style={{ color: '#666' }}>
                Enter the code sent to
              </p>
              <p className="text-base font-semibold mb-5 text-center" style={{ color: '#7B4F9B' }}>
                {credential}
              </p>
              <OTPInput onComplete={handleVerify} key={sessionId} />
              {error && (
                <p className="mb-3 p-2.5 rounded-lg text-sm text-center" style={{ backgroundColor: '#FFEBEE', color: '#C62828' }}>
                  {error}
                </p>
              )}
              <button
                onClick={handleRequestOtp}
                disabled={loading}
                className="w-full mt-2 text-center text-sm font-medium"
                style={{ color: '#7B4F9B' }}
              >
                {loading ? 'Resending...' : "Didn't receive it? Resend code"}
              </button>
              <button
                onClick={() => { setStep('credential'); setError(''); }}
                className="w-full mt-3 text-center text-sm"
                style={{ color: '#888' }}
              >
                &lt; Use a different phone or email
              </button>
            </div>
          )}
        </div>

        {error && step === 'credential' && (
          <div className="mt-3 p-3 rounded-lg text-sm text-center" style={{ backgroundColor: '#FFEBEE', color: '#C62828' }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
