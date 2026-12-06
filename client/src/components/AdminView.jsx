import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  KeyRound,
  MapPin,
  Minus,
  Plus,
  PlusCircle,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api, formatDateTime, formatTime } from '../api';
import EditPatientModal from './EditPatientModal';
import { formatMedicineNamesOnly } from '../constants/medicalOptions';

export default function AdminView() {
  const [tab, setTab] = useState('camps'); // 'camps' | 'users'
  const [camps, setCamps] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Create / Edit Camp Modal
  const [campModalOpen, setCampModalOpen] = useState(false);
  const [editingCampId, setEditingCampId] = useState(null);
  const [campForm, setCampForm] = useState({
    name: '',
    location: '',
    date: new Date().toISOString().slice(0, 10),
    numberOfDoctors: 3,
    doctorNames: {},
    description: '',
    isActive: true,
  });

  // View Camp Patient List Modal + Print View
  const [viewingCamp, setViewingCamp] = useState(null);
  const [campPatients, setCampPatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientDocFilter, setPatientDocFilter] = useState('all');
  const [editingPatient, setEditingPatient] = useState(null);

  // Create User Form
  const [userForm, setUserForm] = useState({
    fullName: '',
    username: '',
    password: '',
    role: 'registration',
    assignedDoctorNo: '',
  });
  const [resetUserModal, setResetUserModal] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [campsRes, usersRes] = await Promise.all([api.camps.list(), api.users.list()]);
      setCamps(campsRes.camps || []);
      setUsers(usersRes.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalPatientsAllCamps = useMemo(
    () => camps.reduce((acc, c) => acc + (c.stats?.totalPatients || 0), 0),
    [camps]
  );

  const activeCampsCount = useMemo(() => camps.filter((c) => c.isActive).length, [camps]);

  function openNewCampModal() {
    setEditingCampId(null);
    setCampForm({
      name: '',
      location: '',
      date: new Date().toISOString().slice(0, 10),
      numberOfDoctors: 3,
      doctorNames: {},
      description: '',
      isActive: true,
    });
    setCampModalOpen(true);
  }

  function openEditCampModal(camp) {
    setEditingCampId(camp.id);
    setCampForm({
      name: camp.name,
      location: camp.location,
      date: camp.date,
      numberOfDoctors: camp.numberOfDoctors,
      doctorNames: { ...(camp.doctorNames || {}) },
      description: camp.description || '',
      isActive: camp.isActive,
    });
    setCampModalOpen(true);
  }

  function adjustDoctorCount(delta) {
    setCampForm((prev) => {
      const current = Number(prev.numberOfDoctors) || 1;
      const next = Math.min(50, Math.max(1, current + delta));
      return { ...prev, numberOfDoctors: next };
    });
  }

  async function handleSaveCamp(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const docCount = Number(campForm.numberOfDoctors);
    if (!Number.isInteger(docCount) || docCount < 1 || docCount > 50) {
      setError('Number of Doctors must be between 1 and 50.');
      return;
    }
    try {
      const payload = {
        ...campForm,
        numberOfDoctors: docCount,
      };
      if (editingCampId) {
        await api.camps.update(editingCampId, payload);
        setSuccessMsg(`Camp "${campForm.name}" updated successfully.`);
      } else {
        await api.camps.create(payload);
        setSuccessMsg(`Camp "${campForm.name}" created successfully.`);
      }
      setCampModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteCamp(camp) {
    const ok = window.confirm(
      `Delete camp "${camp.name}" (${camp.date})?\n\nThis will also delete all ${camp.stats?.totalPatients || 0} patients registered in this camp.`
    );
    if (!ok) return;
    setError('');
    setSuccessMsg('');
    try {
      await api.camps.remove(camp.id);
      setSuccessMsg(`Deleted camp "${camp.name}".`);
      if (viewingCamp?.id === camp.id) setViewingCamp(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openCampPatients(camp) {
    setViewingCamp(camp);
    setPatientSearch('');
    setPatientDocFilter('all');
    setLoadingPatients(true);
    try {
      const data = await api.patients.list({ campId: camp.id });
      setCampPatients(data.patients || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingPatients(false);
    }
  }

  const filteredCampPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    return campPatients.filter((p) => {
      if (patientDocFilter !== 'all' && String(p.doctorNo) !== patientDocFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        String(p.mainListNo).includes(q) ||
        p.doctorToken.toLowerCase().includes(q) ||
        p.healthIssue.toLowerCase().includes(q) ||
        (p.diagnosis && p.diagnosis.toLowerCase().includes(q))
      );
    });
  }, [campPatients, patientSearch, patientDocFilter]);

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    try {
      await api.users.create({
        fullName: userForm.fullName,
        username: userForm.username,
        password: userForm.password,
        role: userForm.role,
        assignedDoctorNo:
          userForm.role === 'doctor' && userForm.assignedDoctorNo ? Number(userForm.assignedDoctorNo) : null,
      });
      setSuccessMsg(`Created ${userForm.role} account "${userForm.username}".`);
      setUserForm({
        fullName: '',
        username: '',
        password: '',
        role: 'registration',
        assignedDoctorNo: '',
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteUser(u) {
    const ok = window.confirm(`Delete user "${u.username}" (${u.fullName})?`);
    if (!ok) return;
    setError('');
    setSuccessMsg('');
    try {
      await api.users.remove(u.id);
      setSuccessMsg(`Deleted user "${u.username}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetUserModal || !newPassword) return;
    try {
      await api.users.update(resetUserModal.id, { password: newPassword });
      setSuccessMsg(`Password updated for "${resetUserModal.username}".`);
      setResetUserModal(null);
      setNewPassword('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page-container">
      {/* Top KPI Strip (hidden when printing camp report) */}
      <div className="no-print">
        <div className="kpi-grid">
          <div className="stat-box">
            <div className="stat-label">Total Medical Camps</div>
            <div className="stat-value">{camps.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Active Camps</div>
            <div className="stat-value" style={{ color: 'var(--green)' }}>
              {activeCampsCount}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Total Patients</div>
            <div className="stat-value" style={{ color: 'var(--saffron-hover)' }}>
              {totalPatientsAllCamps}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Staff &amp; Doctors</div>
            <div className="stat-value">{users.length}</div>
          </div>
        </div>

        {/* Admin Sub-Navigation */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`nav-pill ${tab === 'camps' ? 'active' : ''}`}
              onClick={() => setTab('camps')}
            >
              <Calendar size={17} />
              Camps &amp; Patient Lists ({camps.length})
            </button>
            <button
              type="button"
              className={`nav-pill ${tab === 'users' ? 'active' : ''}`}
              onClick={() => setTab('users')}
            >
              <ShieldCheck size={17} />
              Manage Logins (Registration &amp; Doctors)
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadAll}>
              <RefreshCw size={15} />
              Refresh
            </button>
            {tab === 'camps' && (
              <button type="button" className="btn btn-primary" onClick={openNewCampModal}>
                <PlusCircle size={18} />
                Create New Camp
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="alert-blush" role="alert">
            <AlertTriangle size={20} color="#ca8a04" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="alert-success" role="status">
            <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* TAB 1: CAMPS & PATIENT LISTS */}
        {tab === 'camps' && (
          <>
            {loading && camps.length === 0 ? (
              <div className="card">Loading camps...</div>
            ) : camps.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                <Calendar size={44} color="var(--saffron)" />
                <h3>No Camps Created Yet</h3>
                <p style={{ color: 'var(--text-muted)' }}>
                  Click &ldquo;Create New Camp&rdquo; to add your first VMRK-Khalane medical camp.
                </p>
                <button type="button" className="btn btn-primary" onClick={openNewCampModal}>
                  <PlusCircle size={18} />
                  Create First Camp
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '16px' }}>
                {camps.map((camp) => {
                  const stats = camp.stats || { totalPatients: 0, waitingCount: 0, completedCount: 0, doctorStats: {} };
                  return (
                    <div
                      key={camp.id}
                      className="card"
                      style={{
                        borderLeft: camp.isActive ? '6px solid var(--saffron)' : '6px solid #9ca3af',
                      }}
                    >
                      <div className="camp-card-layout">
                        <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>{camp.name}</h3>
                            {camp.isActive ? (
                              <span className="badge badge-completed">Active Camp</span>
                            ) : (
                              <span className="badge" style={{ background: '#e5e7eb', color: '#4b5563' }}>
                                Inactive
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              gap: '16px',
                              flexWrap: 'wrap',
                              marginTop: '8px',
                              color: 'var(--text-muted)',
                              fontSize: '0.93rem',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <MapPin size={15} color="var(--saffron)" /> {camp.location}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Calendar size={15} color="var(--saffron)" /> {camp.date}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Stethoscope size={15} color="var(--saffron)" />{' '}
                              <strong>{camp.numberOfDoctors}</strong> Doctors
                            </span>
                          </div>

                          {camp.description && (
                            <p style={{ margin: '8px 0 0 0', fontSize: '0.9rem', color: '#4b5563' }}>
                              {camp.description}
                            </p>
                          )}

                          {/* Doctor-wise mini summary pills */}
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                            {Array.from({ length: camp.numberOfDoctors }, (_, i) => i + 1).map((docNo) => {
                              const ds = stats.doctorStats?.[String(docNo)] || {
                                total: 0,
                                waiting: 0,
                                completed: 0,
                              };
                              const docName = camp.doctorNames?.[String(docNo)];
                              return (
                                <span
                                  key={docNo}
                                  style={{
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    padding: '4px 10px',
                                    fontSize: '0.82rem',
                                  }}
                                >
                                  <strong>D{docNo}</strong>
                                  {docName ? ` (${docName})` : ''}: {ds.total} total ({ds.waiting} wait /{' '}
                                  {ds.completed} done)
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {/* Right Side: Total Patients Counter & Actions */}
                        <div className="camp-card-right">
                          <div className="camp-kpi-strip">
                            <div
                              style={{
                                background: 'var(--saffron-soft)',
                                border: '1px solid var(--saffron-border)',
                                borderRadius: '10px',
                                padding: '8px 10px',
                                textAlign: 'center',
                              }}
                            >
                              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#666' }}>PATIENTS</div>
                              <div style={{ fontSize: '1.35rem', fontWeight: 900, color: 'var(--saffron-hover)' }}>
                                {stats.totalPatients}
                              </div>
                            </div>
                            <div
                              style={{
                                background: 'var(--amber-soft)',
                                borderRadius: '10px',
                                padding: '8px 10px',
                                textAlign: 'center',
                              }}
                            >
                              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#666' }}>WAITING</div>
                              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--amber)' }}>
                                {stats.waitingCount}
                              </div>
                            </div>
                            <div
                              style={{
                                background: 'var(--green-soft)',
                                borderRadius: '10px',
                                padding: '8px 10px',
                                textAlign: 'center',
                              }}
                            >
                              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#666' }}>CHECKED</div>
                              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--green)' }}>
                                {stats.completedCount}
                              </div>
                            </div>
                          </div>

                          <div className="camp-actions-row">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => openCampPatients(camp)}
                            >
                              <Eye size={15} />
                              View List
                            </button>
                            <a
                              className="btn btn-outline btn-sm"
                              href={api.camps.downloadCsvUrl(camp.id)}
                              download
                              style={{ textDecoration: 'none' }}
                            >
                              <Download size={15} />
                              CSV / Excel
                            </a>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openEditCampModal(camp)}
                            >
                              <Edit3 size={15} />
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteCamp(camp)}
                            >
                              <Trash2 size={15} />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 2: MANAGE LOGINS (REGISTRATION & DOCTORS) */}
        {tab === 'users' && (
          <div className="grid-reg">
            {/* Create User Card */}
            <div className="card">
              <h3 className="card-title" style={{ color: 'var(--saffron-hover)' }}>
                <UserPlus size={20} />
                Create Staff / Doctor Login
              </h3>
              <form onSubmit={handleCreateUser}>
                <div className="form-group">
                  <label className="form-label">Role *</label>
                  <select
                    className="form-select"
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  >
                    <option value="registration">Registration Staff</option>
                    <option value="doctor">Doctor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Dr. Ramesh Sharma or Desk 2"
                    value={userForm.fullName}
                    onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Username (for Login) *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. reg2, doc3"
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Minimum 4 characters"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    required
                  />
                </div>

                {userForm.role === 'doctor' && (
                  <div className="form-group">
                    <label className="form-label">Default Doctor Queue No. (Optional)</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      className="form-input"
                      placeholder="e.g. 1 for D1, 2 for D2"
                      value={userForm.assignedDoctorNo}
                      onChange={(e) => setUserForm({ ...userForm, assignedDoctorNo: e.target.value })}
                    />
                  </div>
                )}

                <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>
                  <PlusCircle size={18} />
                  Create User Account
                </button>
              </form>
            </div>

            {/* Users Table (Desktop) + Cards (Mobile) */}
            <div className="card">
              <h3 className="card-title">
                <Users size={20} color="var(--saffron)" />
                All Staff &amp; Doctor Accounts ({users.length})
              </h3>
              <div className="desktop-only table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Full Name</th>
                      <th>Username</th>
                      <th>Role</th>
                      <th>Doctor Station</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.fullName}</strong>
                        </td>
                        <td>
                          <code>{u.username}</code>
                        </td>
                        <td>
                          <span className="role-tag">{u.role}</span>
                        </td>
                        <td>{u.assignedDoctorNo ? `D${u.assignedDoctorNo}` : '-'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setResetUserModal(u);
                                setNewPassword('');
                              }}
                              title="Reset Password"
                            >
                              <KeyRound size={14} />
                              Password
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteUser(u)}
                              title="Delete User"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mobile-only">
                {users.map((u) => (
                  <div key={u.id} className="mobile-list-card">
                    <div className="mobile-card-top">
                      <strong style={{ fontSize: '1rem' }}>{u.fullName}</strong>
                      <span className="role-tag">{u.role}</span>
                    </div>
                    <div style={{ fontSize: '0.88rem', color: '#444', marginBottom: 8 }}>
                      Username: <code>{u.username}</code>
                      {u.assignedDoctorNo ? ` • Station: D${u.assignedDoctorNo}` : ''}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setResetUserModal(u);
                          setNewPassword('');
                        }}
                      >
                        <KeyRound size={14} />
                        Password
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteUser(u)}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CAMP PATIENT LIST MODAL (ALSO SERVES AS CLEAN PRINTABLE REPORT!) */}
      {viewingCamp && (
        <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
          <div className="modal-box modal-box-wide">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
                borderBottom: '2px solid var(--saffron)',
                paddingBottom: '12px',
                marginBottom: '14px',
              }}
            >
              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--saffron-hover)' }}>
                  VMRK-KHALANE MEDICAL CAMP • PATIENT REGISTER
                </div>
                <h2 style={{ margin: '2px 0 6px 0' }}>{viewingCamp.name}</h2>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.9rem', color: '#444' }}>
                  <span>
                    <strong>Location:</strong> {viewingCamp.location}
                  </span>
                  <span>
                    <strong>Date:</strong> {viewingCamp.date}
                  </span>
                  <span>
                    <strong>Doctors:</strong> {viewingCamp.numberOfDoctors}
                  </span>
                  <span>
                    <strong>Total Patients:</strong> {campPatients.length}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setViewingCamp(null)}
                aria-label="Close"
              >
                <X size={18} />
                Close
              </button>
            </div>

            <div className="camp-header-row" style={{ marginBottom: '14px' }}>
              <div className="search-filter-row">
                <div className="search-input-wrap">
                  <Search
                    size={15}
                    style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#777' }}
                  />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '32px' }}
                    placeholder="Search patient, #no, issue..."
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                  />
                </div>
                <select
                  className="form-select"
                  style={{ width: 'auto', minWidth: '140px', flex: '1 1 auto' }}
                  value={patientDocFilter}
                  onChange={(e) => setPatientDocFilter(e.target.value)}
                >
                  <option value="all">All Doctors</option>
                  {Array.from({ length: viewingCamp.numberOfDoctors }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={String(n)}>
                      Doctor D{n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="camp-actions-row">
                <a
                  className="btn btn-primary btn-sm"
                  href={api.camps.downloadCsvUrl(viewingCamp.id)}
                  download
                  style={{ textDecoration: 'none' }}
                >
                  <Download size={15} />
                  CSV / Excel
                </a>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
                  <Printer size={15} />
                  Print / PDF
                </button>
              </div>
            </div>

            <div style={{ maxHeight: '55dvh', overflowY: 'auto' }}>
              {loadingPatients ? (
                <div style={{ padding: '24px', textAlign: 'center' }}>Loading patient list...</div>
              ) : (
                <>
                  <div className="desktop-only table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Main No.</th>
                          <th>Doctor Queue</th>
                          <th>Full Name</th>
                          <th>Age / Wt</th>
                          <th>Health Issue</th>
                          <th>Diagnosis</th>
                          <th>Suggested Medicine</th>
                          <th>Reg. Time</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCampPatients.length === 0 ? (
                          <tr>
                            <td colSpan={10} style={{ textAlign: 'center', padding: '24px', color: '#777' }}>
                              No patients found.
                            </td>
                          </tr>
                        ) : (
                          filteredCampPatients.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <strong>#{p.mainListNo}</strong>
                              </td>
                              <td>
                                <span className="badge badge-saffron">{p.doctorToken}</span>
                              </td>
                              <td>
                                <strong>{p.fullName}</strong>
                              </td>
                              <td>
                                {p.age}y / {p.weight}kg
                              </td>
                              <td>{p.healthIssue}</td>
                              <td>{p.diagnosis || '-'}</td>
                              <td style={{ whiteSpace: 'pre-line' }}>{p.suggestedMedicine || '-'}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>{formatTime(p.registeredAt)}</td>
                              <td>
                                {p.status === 'completed' ? (
                                  <span className="badge badge-completed">Checked</span>
                                ) : (
                                  <span className="badge badge-waiting">Waiting</span>
                                )}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => setEditingPatient(p)}
                                  title="Edit patient info"
                                >
                                  <Edit3 size={14} />
                                  Edit
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="mobile-only">
                    {filteredCampPatients.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '24px', color: '#777' }}>
                        No patients found.
                      </div>
                    ) : (
                      filteredCampPatients.map((p) => (
                        <div key={p.id} className="mobile-list-card">
                          <div className="mobile-card-top">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <strong>Main #{p.mainListNo}</strong>
                              <span className="badge badge-saffron">{p.doctorToken}</span>
                            </div>
                            {p.status === 'completed' ? (
                              <span className="badge badge-completed">Checked</span>
                            ) : (
                              <span className="badge badge-waiting">Waiting</span>
                            )}
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                            {p.fullName}{' '}
                            <span style={{ fontWeight: 500, fontSize: '0.84rem', color: '#666' }}>
                              ({p.age}y / {p.weight}kg)
                            </span>
                          </div>
                          <div style={{ fontSize: '0.86rem', color: '#555', marginTop: 2 }}>
                            Reg: {formatTime(p.registeredAt)} • Issue: {p.healthIssue}
                          </div>
                          {p.diagnosis && (
                            <div style={{ fontSize: '0.86rem', marginTop: 4 }}>
                              <strong>Diagnosis:</strong> {p.diagnosis}
                            </div>
                          )}
                          {p.suggestedMedicine && (
                            <div style={{ fontSize: '0.86rem', marginTop: 2, whiteSpace: 'pre-line' }}>
                              <strong>Medicine:</strong> {p.suggestedMedicine}
                            </div>
                          )}
                          <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setEditingPatient(p)}
                            >
                              <Edit3 size={14} />
                              Edit Patient Info
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRINT-ONLY PROFESSIONAL FORMATTED PDF REPORT (NO DOCTOR QUEUE, ONLY MEDICINE NAMES) */}
      {viewingCamp && (
        <div className="print-only pdf-report">
          <div className="pdf-header">
            <div>
              <h1 className="pdf-org-title">VMRK-KHALANE MEDICAL CAMP</h1>
              <div className="pdf-org-sub">
                Vishav Manav Ruhani Kendra — Official Patient Register &amp; Medical Report
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '0.8rem', color: '#4b5563' }}>
              <div>
                <strong>Generated:</strong> {formatDateTime(new Date().toISOString())}
              </div>
              <div style={{ marginTop: 3 }}>
                <span className="pdf-status-pill pdf-status-checked">
                  {viewingCamp.isActive ? 'Active Camp' : 'Completed Camp'}
                </span>
              </div>
            </div>
          </div>

          <div className="pdf-meta-box">
            <div className="pdf-meta-grid">
              <div>
                <span className="pdf-meta-label">Camp Name</span>
                <span className="pdf-meta-value">{viewingCamp.name}</span>
              </div>
              <div>
                <span className="pdf-meta-label">Location</span>
                <span className="pdf-meta-value">{viewingCamp.location}</span>
              </div>
              <div>
                <span className="pdf-meta-label">Camp Date</span>
                <span className="pdf-meta-value">{viewingCamp.date}</span>
              </div>
              <div>
                <span className="pdf-meta-label">Total Doctors</span>
                <span className="pdf-meta-value">{viewingCamp.numberOfDoctors}</span>
              </div>
              <div>
                <span className="pdf-meta-label">Total Patients (Listed)</span>
                <span className="pdf-meta-value">{filteredCampPatients.length}</span>
              </div>
              <div>
                <span className="pdf-meta-label">Checked / Waiting</span>
                <span className="pdf-meta-value">
                  {filteredCampPatients.filter((p) => p.status === 'completed').length} Checked /{' '}
                  {filteredCampPatients.filter((p) => p.status === 'waiting').length} Waiting
                </span>
              </div>
            </div>
            {viewingCamp.description && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #f0c097', fontSize: '0.84rem' }}>
                <strong>Camp Details:</strong> {viewingCamp.description}
              </div>
            )}
          </div>

          <table className="pdf-table">
            <thead>
              <tr>
                <th style={{ width: '58px', textAlign: 'center' }}>Main #</th>
                <th style={{ width: '17%' }}>Patient Name</th>
                <th style={{ width: '76px' }}>Age / Wt</th>
                <th style={{ width: '19%' }}>Health Issue</th>
                <th style={{ width: '17%' }}>Diagnosis</th>
                <th style={{ width: '21%' }}>Medicine</th>
                <th style={{ width: '68px' }}>Time</th>
                <th style={{ width: '74px', textAlign: 'center' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredCampPatients.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '18px', color: '#6b7280' }}>
                    No patients recorded for this filter.
                  </td>
                </tr>
              ) : (
                filteredCampPatients.map((p) => (
                  <tr key={p.id}>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>#{p.mainListNo}</td>
                    <td style={{ fontWeight: 700 }}>{p.fullName}</td>
                    <td>
                      {p.age}y / {p.weight}kg
                    </td>
                    <td>{p.healthIssue}</td>
                    <td>{p.diagnosis || '-'}</td>
                    <td style={{ whiteSpace: 'pre-line', fontWeight: 500 }}>
                      {formatMedicineNamesOnly(p.suggestedMedicine)}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatTime(p.registeredAt)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span
                        className={`pdf-status-pill ${
                          p.status === 'completed' ? 'pdf-status-checked' : 'pdf-status-waiting'
                        }`}
                      >
                        {p.status === 'completed' ? 'Checked' : 'Waiting'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="pdf-footer">
            <div>
              <strong>VMRK-Khalane Medical Camp Seva</strong> • Keep serving humanity.
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ borderTop: '1px solid #6b7280', width: '190px', paddingTop: '4px', marginTop: '24px' }}>
                Camp Coordinator / Doctor Signature
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT CAMP MODAL */}
      {campModalOpen && (
        <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h2 className="card-title" style={{ color: 'var(--saffron-hover)' }}>
              <Calendar size={21} />
              {editingCampId ? 'Edit Medical Camp' : 'Create New Medical Camp'}
            </h2>
            <form onSubmit={handleSaveCamp}>
              <div className="form-group">
                <label className="form-label">Camp Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. VMRK-Khalane Mega Health Camp"
                  value={campForm.name}
                  onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Location *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Khalane Community Hall"
                  value={campForm.location}
                  onChange={(e) => setCampForm({ ...campForm, location: e.target.value })}
                  required
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Camp Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    value={campForm.date}
                    onChange={(e) => setCampForm({ ...campForm, date: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="camp-doctors-input">
                    No. of Doctors (1–50) *
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => adjustDoctorCount(-1)}
                      aria-label="Decrease doctors"
                      style={{ minWidth: '44px', minHeight: '44px', padding: '8px' }}
                    >
                      <Minus size={18} />
                    </button>
                    <input
                      id="camp-doctors-input"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className="form-input"
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      value={campForm.numberOfDoctors}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        if (raw === '') {
                          setCampForm({ ...campForm, numberOfDoctors: '' });
                          return;
                        }
                        const num = Math.min(50, Number(raw));
                        setCampForm({ ...campForm, numberOfDoctors: num });
                      }}
                      onBlur={() => {
                        const n = Number(campForm.numberOfDoctors);
                        if (!n || n < 1) {
                          setCampForm((prev) => ({ ...prev, numberOfDoctors: 1 }));
                        } else if (n > 50) {
                          setCampForm((prev) => ({ ...prev, numberOfDoctors: 50 }));
                        }
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => adjustDoctorCount(1)}
                      aria-label="Increase doctors"
                      style={{ minWidth: '44px', minHeight: '44px', padding: '8px' }}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Optional Doctor Names for D1..DN */}
              <div className="form-group">
                <label className="form-label">Doctor Names (Optional — shown on queue buttons)</label>
                <div className="grid-2" style={{ gap: '8px', maxHeight: '190px', overflowY: 'auto', paddingRight: '2px' }}>
                  {Array.from(
                    { length: Math.min(50, Math.max(1, Number(campForm.numberOfDoctors) || 1)) },
                    (_, i) => i + 1
                  ).map((n) => (
                    <input
                      key={n}
                      type="text"
                      className="form-input"
                      style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                      placeholder={`D${n} Name (e.g. Dr. Singh)`}
                      value={campForm.doctorNames[String(n)] || ''}
                      onChange={(e) =>
                        setCampForm({
                          ...campForm,
                          doctorNames: { ...campForm.doctorNames, [String(n)]: e.target.value },
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Camp Details / Notes</label>
                <textarea
                  rows={2}
                  className="form-textarea"
                  placeholder="e.g. Free Eye, BP, Sugar & General Checkup..."
                  value={campForm.description}
                  onChange={(e) => setCampForm({ ...campForm, description: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  id="camp-active-chk"
                  type="checkbox"
                  checked={campForm.isActive}
                  onChange={(e) => setCampForm({ ...campForm, isActive: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: 'var(--saffron)' }}
                />
                <label htmlFor="camp-active-chk" style={{ fontWeight: 700, cursor: 'pointer' }}>
                  Mark this camp as Active
                </label>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '12px' }}>
                <button type="button" className="btn btn-outline" onClick={() => setCampModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingCampId ? 'Update Camp' : 'Create Camp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetUserModal && (
        <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="card-title">Reset Password for {resetUserModal.username}</h3>
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label className="form-label">New Password *</label>
                <input
                  type="text"
                  className="form-input"
                  minLength={4}
                  placeholder="Enter new password (min 4 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setResetUserModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <EditPatientModal
        patient={editingPatient}
        camp={viewingCamp}
        onClose={() => setEditingPatient(null)}
        onSaved={async () => {
          setEditingPatient(null);
          if (viewingCamp) {
            await openCampPatients(viewingCamp);
          }
          await loadAll();
        }}
      />
    </div>
  );
}
