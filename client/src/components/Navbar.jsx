import React from 'react';
import { HeartHandshake, LogOut, ShieldCheck, Stethoscope, UserPlus } from 'lucide-react';

export default function Navbar({ user, activeTab, setActiveTab, onLogout }) {
  return (
    <header className="topbar no-print">
      <div className="topbar-inner">
        <div className="brand-group">
          <div className="brand-emblem" aria-hidden="true">
            <HeartHandshake size={26} strokeWidth={2.2} />
          </div>
          <div>
            <div className="brand-title">VMRK-Khalane</div>
            <div className="brand-subtitle">Know Thyself as Soul • Medical Camp Seva</div>
          </div>
        </div>

        {user && (
          <div className="nav-actions">
            {user.role === 'admin' && (
              <div className="admin-nav-pills">
                <button
                  type="button"
                  className={`nav-pill ${activeTab === 'admin' ? 'active' : ''}`}
                  onClick={() => setActiveTab('admin')}
                >
                  <ShieldCheck size={16} />
                  <span>Admin</span>
                </button>
                <button
                  type="button"
                  className={`nav-pill ${activeTab === 'registration' ? 'active' : ''}`}
                  onClick={() => setActiveTab('registration')}
                >
                  <UserPlus size={16} />
                  <span>Register</span>
                </button>
                <button
                  type="button"
                  className={`nav-pill ${activeTab === 'doctor' ? 'active' : ''}`}
                  onClick={() => setActiveTab('doctor')}
                >
                  <Stethoscope size={16} />
                  <span>Doctor</span>
                </button>
              </div>
            )}

            <div className="user-logout-group">
              <div className="user-chip">
                <span className="user-chip-name">{user.fullName || user.username}</span>
                <span className="role-tag">{user.role}</span>
              </div>

              <button type="button" className="btn btn-outline btn-sm" onClick={onLogout}>
                <LogOut size={16} />
                Logout
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
