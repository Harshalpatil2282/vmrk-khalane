import React, { useEffect, useState } from 'react';
import { api, clearSession, getStoredToken, getStoredUser, saveSession } from './api';
import Navbar from './components/Navbar';
import LoginView from './components/LoginView';
import AdminView from './components/AdminView';
import RegistrationView from './components/RegistrationView';
import DoctorView from './components/DoctorView';

export default function App() {
  const [user, setUser] = useState(() => getStoredUser());
  const [checkingSession, setCheckingSession] = useState(() => Boolean(getStoredToken()));
  const [activeTab, setActiveTab] = useState(() => {
    const u = getStoredUser();
    if (!u) return 'login';
    return u.role === 'admin' ? 'admin' : u.role;
  });

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }

    api.auth
      .me()
      .then((res) => {
        setUser(res.user);
        saveSession(token, res.user);
        setActiveTab((prev) => {
          if (prev && prev !== 'login') return prev;
          return res.user.role === 'admin' ? 'admin' : res.user.role;
        });
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  function handleLoginSuccess(token, loggedInUser) {
    saveSession(token, loggedInUser);
    setUser(loggedInUser);
    setActiveTab(loggedInUser.role === 'admin' ? 'admin' : loggedInUser.role);
  }

  async function handleLogout() {
    try {
      await api.auth.logout();
    } catch {
      // ignore
    }
    clearSession();
    setUser(null);
    setActiveTab('login');
  }

  if (checkingSession) {
    return (
      <div>
        <Navbar user={null} />
        <div className="page-container">
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
            Checking session...
          </div>
        </div>
      </div>
    );
  }

  // Enforce strict role-based view access
  let view = null;
  if (!user) {
    view = <LoginView onLoginSuccess={handleLoginSuccess} />;
  } else if (user.role === 'admin') {
    if (activeTab === 'registration') view = <RegistrationView user={user} />;
    else if (activeTab === 'doctor') view = <DoctorView user={user} />;
    else view = <AdminView />;
  } else if (user.role === 'registration') {
    view = <RegistrationView user={user} />;
  } else if (user.role === 'doctor') {
    view = <DoctorView user={user} />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
      />
      <main style={{ flex: 1 }}>{view}</main>
      <footer
        className="no-print"
        style={{
          textAlign: 'center',
          padding: '14px 16px',
          fontSize: '0.84rem',
          color: '#666666',
          borderTop: '1px solid #dcdcdc',
          background: '#f5f5f5',
          marginTop: '30px',
        }}
      >
        VMRK-Khalane • Vishav Manav Ruhani Kendra Medical Camp Portal
      </footer>
    </div>
  );
}
