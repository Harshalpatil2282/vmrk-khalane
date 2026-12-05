import React, { useState } from 'react';
import { AlertTriangle, Eye, EyeOff, HeartHandshake, LogIn, ShieldCheck, Stethoscope, UserPlus } from 'lucide-react';
import { api } from '../api';

export default function LoginView({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    try {
      setLoading(true);
      const data = await api.auth.login(username.trim(), password);
      onLoginSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message || 'Login failed. Please check username and password.');
    } finally {
      setLoading(false);
    }
  }

  function fillQuick(u, p) {
    setUsername(u);
    setPassword(p);
    setError('');
  }

  return (
    <div className="page-container">
      {/* Hero Banner matching VMRK screenshot theme */}
      <div className="hero-banner">
        <div className="hero-grid">
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: '#ffffff',
                padding: '6px 14px',
                borderRadius: '999px',
                fontWeight: 700,
                fontSize: '0.84rem',
                color: 'var(--saffron-hover)',
                marginBottom: '12px',
              }}
            >
              <HeartHandshake size={18} />
              Vishav Manav Ruhani Kendra — Khalane
            </div>
            <h1 className="hero-title">
              VMRK-Khalane Medical Camp Seva
            </h1>
            <div className="hero-quotes">
              <div>Keep doing good for humanity.</div>
              <div>Keep loving humanity.</div>
              <div>Keep serving humanity.</div>
              <div>Be one with humanity.</div>
              <div>Be of some use to humanity.</div>
            </div>
          </div>

          {/* Simple Large Login Card */}
          <div className="card" style={{ padding: '22px', width: '100%', maxWidth: '460px', justifySelf: 'center' }}>
            <h2 className="card-title" style={{ fontSize: '1.35rem', marginBottom: '6px' }}>
              <LogIn size={22} color="var(--saffron)" />
              Staff &amp; Doctor Login
            </h2>
            <p style={{ margin: '0 0 16px 0', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Enter your Username and Password given by Admin.
            </p>

            {error && (
              <div className="alert-blush" role="alert">
                <AlertTriangle size={20} color="#ca8a04" style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="login-username">
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  className="form-input"
                  placeholder="Enter username (e.g. reg1, doc1, admin)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="login-password">
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: '46px' }}
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '6px',
                      color: '#555',
                    }}
                  >
                    {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg"
                style={{ width: '100%', marginTop: '6px' }}
                disabled={loading}
              >
                <LogIn size={20} />
                {loading ? 'Logging in...' : 'LOGIN TO CAMP PORTAL'}
              </button>
            </form>

            {/* Helpful quick-fill for seeded accounts (can be removed or hidden once passwords change) */}
            <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid #eeeeee' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#666', marginBottom: '8px' }}>
                Quick Demo Login Fill:
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => fillQuick('admin', 'admin123')}
                >
                  <ShieldCheck size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Admin
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => fillQuick('reg1', 'reg123')}
                >
                  <UserPlus size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Registration (reg1)
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => fillQuick('doc1', 'doc123')}
                >
                  <Stethoscope size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Doctor 1 (doc1)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Simple Role Cards */}
      <div className="grid-3">
        <div className="card">
          <h3 className="card-title" style={{ color: 'var(--saffron-hover)' }}>
            <UserPlus size={20} />
            1. Easy Patient Registration
          </h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem' }}>
            Enter patient name, age, weight (0–120 kg), health issue, and pick Doctor 1, 2, 3... Instantly generates Main List No. and Doctor Queue No.
          </p>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ color: 'var(--saffron-hover)' }}>
            <Stethoscope size={20} />
            2. Doctor Queue &amp; Medicine
          </h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem' }}>
            Doctors see one patient at a time in queue order, add disease and suggested medicine, click Done, and the next patient appears automatically.
          </p>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ color: 'var(--saffron-hover)' }}>
            <ShieldCheck size={20} />
            3. Admin Camp Reports
          </h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem' }}>
            Admin creates camps, sets doctor counts, manages staff logins, tracks camp-wise patient counts, and downloads lists with camp headings.
          </p>
        </div>
      </div>
    </div>
  );
}
