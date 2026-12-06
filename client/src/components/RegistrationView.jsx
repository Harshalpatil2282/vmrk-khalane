import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ListOrdered,
  MapPin,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, formatTime } from '../api';
import EditPatientModal from './EditPatientModal';
import { COMMON_HEALTH_ISSUES, isTagSelected, toggleCommaTag } from '../constants/medicalOptions';

export default function RegistrationView({ user }) {
  const [camps, setCamps] = useState([]);
  const [selectedCampId, setSelectedCampId] = useState('');
  const [patients, setPatients] = useState([]);
  const [loadingCamps, setLoadingCamps] = useState(true);
  const [loadingPatients, setLoadingPatients] = useState(false);

  // Registration Form State
  const [fName, setFName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState(60);
  const [healthIssue, setHealthIssue] = useState('');
  const [doctorNo, setDoctorNo] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [tokenSlip, setTokenSlip] = useState(null);
  const [editingPatient, setEditingPatient] = useState(null);

  // List & Queue View State
  const [listTab, setListTab] = useState('queues'); // 'queues' | 'main'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const selectedCamp = useMemo(
    () => camps.find((c) => c.id === selectedCampId) || null,
    [camps, selectedCampId]
  );

  const loadCamps = useCallback(async () => {
    try {
      setLoadingCamps(true);
      const data = await api.camps.list();
      const list = data.camps || [];
      setCamps(list);
      setSelectedCampId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        const active = list.find((c) => c.isActive) || list[0];
        return active ? active.id : '';
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCamps(false);
    }
  }, []);

  const loadPatients = useCallback(async () => {
    if (!selectedCampId) {
      setPatients([]);
      return;
    }
    try {
      setLoadingPatients(true);
      const data = await api.patients.list({ campId: selectedCampId });
      setPatients(data.patients || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingPatients(false);
    }
  }, [selectedCampId]);

  useEffect(() => {
    loadCamps();
  }, [loadCamps]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  // Reset doctorNo to 1 if selected camp has fewer doctors
  useEffect(() => {
    if (selectedCamp && doctorNo > selectedCamp.numberOfDoctors) {
      setDoctorNo(1);
    }
  }, [selectedCamp, doctorNo]);

  function handleIssueChip(issue) {
    setHealthIssue((prev) => toggleCommaTag(prev, issue));
  }

  function adjustWeight(delta) {
    setWeight((prev) => {
      const next = Math.min(120, Math.max(0, Number(prev || 0) + delta));
      return Math.round(next * 10) / 10;
    });
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');

    if (!selectedCampId) {
      setError('Please select a camp first. (कृपया प्रथम शिबिर निवडा.)');
      return;
    }
    if (!fName.trim() || !lastName.trim()) {
      setError('Please enter First Name and Last Name. (कृपया पहिले नाव व आडनाव लिहा.)');
      return;
    }
    const parsedAge = Number(age);
    if (age === '' || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      setError('Please enter a valid Age between 0 and 120. (कृपया ० ते १२० दरम्यान योग्य वय लिहा.)');
      return;
    }
    const parsedWeight = Number(weight);
    if (weight === '' || Number.isNaN(parsedWeight) || parsedWeight < 0 || parsedWeight > 120) {
      setError('Weight must be between 0 and 120 kg. (वजन ० ते १२० किलो दरम्यान असावे.)');
      return;
    }
    if (!healthIssue.trim()) {
      setError('Please enter or tap the Health Issue. (कृपया आरोग्य समस्या लिहा किंवा निवडा.)');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patients.register({
        campId: selectedCampId,
        fName: fName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        age: parsedAge,
        weight: parsedWeight,
        healthIssue: healthIssue.trim(),
        doctorNo,
      });

      setTokenSlip({
        patient: res.patient,
        camp: selectedCamp,
      });

      // Clear patient fields for quick next registration, keeping camp & weight slider ready
      setFName('');
      setMiddleName('');
      setLastName('');
      setAge('');
      setWeight(60);
      setHealthIssue('');

      await Promise.all([loadPatients(), loadCamps()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePatient(p) {
    const ok = window.confirm(
      `Remove patient "${p.fullName}" (Main #${p.mainListNo}, ${p.doctorToken})?`
    );
    if (!ok) return;
    try {
      await api.patients.remove(p.id);
      await Promise.all([loadPatients(), loadCamps()]);
    } catch (err) {
      setError(err.message);
    }
  }

  // Group patients by doctor for the small doctor queues view
  const doctorNumbers = useMemo(() => {
    if (!selectedCamp) return [];
    return Array.from({ length: selectedCamp.numberOfDoctors }, (_, i) => i + 1);
  }, [selectedCamp]);

  const doctorWaitingCounts = useMemo(() => {
    const counts = {};
    for (const n of doctorNumbers) counts[n] = 0;
    for (const p of patients) {
      if (p.status === 'waiting') {
        counts[p.doctorNo] = (counts[p.doctorNo] || 0) + 1;
      }
    }
    return counts;
  }, [patients, doctorNumbers]);

  const filteredMainPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        String(p.mainListNo).includes(q) ||
        p.doctorToken.toLowerCase().includes(q) ||
        p.healthIssue.toLowerCase().includes(q)
      );
    });
  }, [patients, search, statusFilter]);

  if (loadingCamps && camps.length === 0) {
    return (
      <div className="page-container">
        <div className="card">Loading medical camps...</div>
      </div>
    );
  }

  if (camps.length === 0) {
    return (
      <div className="page-container">
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <AlertTriangle size={40} color="var(--saffron)" />
          <h2>No Medical Camp Created Yet</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Please ask the Admin to create a medical camp first before registering patients.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Active Camp Banner */}
      <div className="card no-print" style={{ marginBottom: '16px', borderLeft: '6px solid var(--saffron)' }}>
        <div className="camp-header-row">
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--saffron-hover)', textTransform: 'uppercase' }}>
              Active Medical Camp • सक्रिय वैद्यकीय शिबिर
            </div>
            <h2 style={{ margin: '2px 0 6px 0', fontSize: '1.25rem' }}>
              {selectedCamp?.name}
            </h2>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={15} color="var(--saffron)" /> {selectedCamp?.location}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Calendar size={15} color="var(--saffron)" /> {selectedCamp?.date}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Stethoscope size={15} color="var(--saffron)" /> {selectedCamp?.numberOfDoctors} Doctors (डॉक्टर)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Users size={15} color="var(--saffron)" /> Total (एकूण): <strong>{patients.length}</strong>
              </span>
            </div>
          </div>

          <div className="camp-controls-row">
            <div className="camp-select-box">
              <label className="form-label" htmlFor="reg-camp-select" style={{ marginBottom: 4, fontSize: '0.8rem' }}>
                Switch Camp / शिबिर बदला:
              </label>
              <select
                id="reg-camp-select"
                className="form-select"
                value={selectedCampId}
                onChange={(e) => setSelectedCampId(e.target.value)}
              >
                {camps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.date}) {c.isActive ? '• Active' : ''}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                loadCamps();
                loadPatients();
              }}
            >
              <RefreshCw size={15} />
              Refresh / रिफ्रेश
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Registration Form (Left) + Queues & Main List (Right) */}
      <div className="grid-reg no-print">
        {/* LEFT: SIMPLE STEP-BY-STEP REGISTRATION FORM */}
        <div className="card">
          <h2 className="card-title" style={{ color: 'var(--saffron-hover)', fontSize: '1.18rem' }}>
            <UserPlus size={22} />
            New Patient Registration • नवीन रुग्ण नोंदणी
          </h2>

          {error && (
            <div className="alert-blush" role="alert">
              <AlertTriangle size={20} color="#ca8a04" style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleRegister}>
            {/* Step 1: Patient Name */}
            <div className="form-group">
              <label className="form-label" htmlFor="p-fname">
                1. First Name * (पहिले नाव *)
              </label>
              <input
                id="p-fname"
                type="text"
                className="form-input"
                placeholder="Enter First Name (पहिले नाव लिहा)"
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                required
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="p-mname">
                  Middle Name (मधले नाव)
                </label>
                <input
                  id="p-mname"
                  type="text"
                  className="form-input"
                  placeholder="Optional (ऐच्छिक)"
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="p-lname">
                  Last Name * (आडनाव *)
                </label>
                <input
                  id="p-lname"
                  type="text"
                  className="form-input"
                  placeholder="Enter Last Name (आडनाव लिहा)"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Step 2: Age and Weight (0-120) */}
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="p-age">
                  2. Age (Years) * (वय - वर्षे *)
                </label>
                <input
                  id="p-age"
                  type="number"
                  min={0}
                  max={120}
                  className="form-input"
                  placeholder="0 - 120"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="p-weight">
                  3. Weight (0–120 kg) * (वजन - किलो *)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => adjustWeight(-1)}
                    aria-label="Decrease weight"
                    style={{ padding: '10px' }}
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    id="p-weight"
                    type="number"
                    min={0}
                    max={120}
                    step="0.5"
                    className="form-input"
                    style={{ textAlign: 'center', fontWeight: 700 }}
                    value={weight}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setWeight('');
                      } else {
                        const n = Math.min(120, Math.max(0, Number(val)));
                        setWeight(n);
                      }
                    }}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => adjustWeight(1)}
                    aria-label="Increase weight"
                    style={{ padding: '10px' }}
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>

            <div className="form-group" style={{ marginTop: '-6px' }}>
              <input
                type="range"
                min={0}
                max={120}
                step={1}
                className="weight-slider"
                value={weight === '' ? 0 : Number(weight)}
                onChange={(e) => setWeight(Number(e.target.value))}
                aria-label="Weight slider 0 to 120 kg"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#666' }}>
                <span>0 kg</span>
                <span>Weight (वजन): <strong>{weight === '' ? 0 : weight} kg</strong></span>
                <span>120 kg</span>
              </div>
            </div>

            {/* Step 4: Health Issue */}
            <div className="form-group">
              <label className="form-label" htmlFor="p-issue">
                4. Health Issue / Problem * (आरोग्य समस्या / त्रास *)
              </label>
              <input
                id="p-issue"
                type="text"
                className="form-input"
                placeholder="Type or tap health issue below (त्रास निवडा किंवा लिहा)..."
                value={healthIssue}
                onChange={(e) => setHealthIssue(e.target.value)}
                required
              />
              <div className="chip-list">
                {COMMON_HEALTH_ISSUES.map((issue) => {
                  const active = isTagSelected(healthIssue, issue);
                  return (
                    <button
                      type="button"
                      key={issue}
                      className={`chip-btn ${active ? 'selected' : ''}`}
                      onClick={() => handleIssueChip(issue)}
                    >
                      {issue}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 5: Select Doctor No */}
            <div className="form-group">
              <label className="form-label">
                5. Select Doctor Queue (1 to {selectedCamp?.numberOfDoctors}) * (डॉक्टर रांग निवडा *)
              </label>
              <div className="doctor-grid">
                {doctorNumbers.map((num) => {
                  const docName = selectedCamp?.doctorNames?.[String(num)] || `Doctor ${num} (डॉ. ${num})`;
                  const waitCount = doctorWaitingCounts[num] || 0;
                  const isSelected = doctorNo === num;
                  return (
                    <button
                      type="button"
                      key={num}
                      className={`doctor-card-btn ${isSelected ? 'selected' : ''}`}
                      onClick={() => setDoctorNo(num)}
                    >
                      <span className="doc-num">D{num}</span>
                      <span className="doc-name">{docName}</span>
                      <span className="doc-wait">{waitCount} waiting (प्रतीक्षेत)</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: '6px' }}
              disabled={submitting}
            >
              <CheckCircle2 size={21} />
              {submitting
                ? 'Saving Patient... (माहिती जतन होत आहे...)'
                : `REGISTER PATIENT (रुग्ण नोंदणी) • D${doctorNo}`}
            </button>
          </form>
        </div>

        {/* RIGHT: DOCTOR-WISE SMALL QUEUES + MAIN LIST */}
        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`nav-pill ${listTab === 'queues' ? 'active' : ''}`}
                onClick={() => setListTab('queues')}
              >
                <Stethoscope size={17} />
                Doctor Queues • डॉक्टर रांगा ({doctorNumbers.length})
              </button>
              <button
                type="button"
                className={`nav-pill ${listTab === 'main' ? 'active' : ''}`}
                onClick={() => setListTab('main')}
              >
                <ListOrdered size={17} />
                Main List • मुख्य यादी ({patients.length})
              </button>
            </div>

            {listTab === 'main' && (
              <div className="search-filter-row">
                <div className="search-input-wrap">
                  <Search
                    size={16}
                    style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#777' }}
                  />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '32px' }}
                    placeholder="Search name / नाव किंवा नं..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="form-select"
                  style={{ width: 'auto', minWidth: '150px', flex: '1 1 auto' }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Status (सर्व)</option>
                  <option value="waiting">Waiting (प्रतीक्षेत)</option>
                  <option value="completed">Checked (तपासलेले)</option>
                </select>
              </div>
            )}
          </div>

          {loadingPatients && patients.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading queues...
            </div>
          ) : listTab === 'queues' ? (
            /* Small Small Queues for Each Doctor */
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '14px',
              }}
            >
              {doctorNumbers.map((num) => {
                const docName = selectedCamp?.doctorNames?.[String(num)] || `Doctor ${num}`;
                const docWaiting = patients
                  .filter((p) => p.doctorNo === num && p.status === 'waiting')
                  .sort((a, b) => a.doctorQueueNo - b.doctorQueueNo);
                const docCompletedCount = patients.filter(
                  (p) => p.doctorNo === num && p.status === 'completed'
                ).length;

                return (
                  <div
                    key={num}
                    style={{
                      border: '1.5px solid #e2e2e2',
                      borderRadius: '10px',
                      background: '#fafafa',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        background: 'var(--saffron-soft)',
                        borderBottom: '1px solid var(--saffron-border)',
                        padding: '10px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--saffron-hover)', fontSize: '1.05rem' }}>
                          Doctor D{num}
                        </strong>
                        <div style={{ fontSize: '0.78rem', color: '#555' }}>{docName}</div>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: '0.78rem', fontWeight: 700 }}>
                        <div style={{ color: 'var(--amber)' }}>{docWaiting.length} Waiting (प्रतीक्षेत)</div>
                        <div style={{ color: 'var(--green)' }}>{docCompletedCount} Checked (तपासलेले)</div>
                      </div>
                    </div>

                    <div style={{ padding: '10px', maxHeight: '420px', overflowY: 'auto' }}>
                      {docWaiting.length === 0 ? (
                        <div style={{ textAlign: 'center', color: '#888', padding: '18px 8px', fontSize: '0.9rem' }}>
                          No patients waiting (प्रतीक्षेत कोणी नाही)
                        </div>
                      ) : (
                        docWaiting.map((p, idx) => (
                          <div
                            key={p.id}
                            style={{
                              background: '#ffffff',
                              border: idx === 0 ? '2px solid var(--saffron)' : '1px solid #e5e7eb',
                              borderRadius: '8px',
                              padding: '9px 10px',
                              marginBottom: '8px',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                              <span className="badge badge-saffron">
                                D{p.doctorNo} #{p.doctorQueueNo}
                              </span>
                              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#555' }}>
                                Main #{p.mainListNo}
                              </span>
                            </div>
                            <div style={{ fontWeight: 700, marginTop: 4 }}>{p.fullName}</div>
                            <div style={{ fontSize: '0.8rem', color: '#555' }}>
                              Age {p.age} • {p.weight} kg • {p.healthIssue}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 6 }}>
                              {idx === 0 ? (
                                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--saffron-hover)' }}>
                                  ▶ Next / पुढील तपासणी
                                </span>
                              ) : (
                                <span />
                              )}
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ minHeight: '30px', padding: '3px 8px', fontSize: '0.76rem' }}
                                onClick={() => setEditingPatient(p)}
                              >
                                <Edit3 size={12} />
                                Edit (बदला)
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Main List of Total Patients - Table on Desktop, Cards on Mobile */
            <>
              <div className="desktop-only table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Main No. (मुख्य क्र.)</th>
                      <th>Doctor (डॉक्टर)</th>
                      <th>Name (नाव)</th>
                      <th>Age / Wt (वय / वजन)</th>
                      <th>Health Issue (त्रास)</th>
                      <th>Time (वेळ)</th>
                      <th>Status (स्थिती)</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMainPatients.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: '#777' }}>
                          No patients found in this list.
                        </td>
                      </tr>
                    ) : (
                      filteredMainPatients.map((p) => (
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
                            {p.age} yrs / {p.weight} kg
                          </td>
                          <td>{p.healthIssue}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <Clock size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                            {formatTime(p.registeredAt)}
                          </td>
                          <td>
                            {p.status === 'completed' ? (
                              <span className="badge badge-completed">Checked</span>
                            ) : (
                              <span className="badge badge-waiting">Waiting</span>
                            )}
                          </td>
                          <td>
                            {(user.role === 'admin' || user.role === 'registration') && (
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => setEditingPatient(p)}
                                  title="Edit patient info"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeletePatient(p)}
                                  title="Remove entry"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mobile-only">
                {filteredMainPatients.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '24px', color: '#777' }}>
                    No patients found in this list.
                  </div>
                ) : (
                  filteredMainPatients.map((p) => (
                    <div key={p.id} className="mobile-list-card">
                      <div className="mobile-card-top">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '1rem' }}>Main #{p.mainListNo}</strong>
                          <span className="badge badge-saffron">{p.doctorToken}</span>
                        </div>
                        {p.status === 'completed' ? (
                          <span className="badge badge-completed">Checked (तपासलेले)</span>
                        ) : (
                          <span className="badge badge-waiting">Waiting (प्रतीक्षेत)</span>
                        )}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{p.fullName}</div>
                      <div style={{ fontSize: '0.88rem', color: '#444', marginTop: 3 }}>
                        Age (वय) {p.age} • {p.weight} kg • {formatTime(p.registeredAt)}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--saffron-hover)', fontWeight: 600, marginTop: 4 }}>
                        Issue (त्रास): {p.healthIssue}
                      </div>
                      {(user.role === 'admin' || user.role === 'registration') && (
                        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setEditingPatient(p)}
                          >
                            <Edit3 size={14} />
                            Edit (बदला)
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeletePatient(p)}
                          >
                            <Trash2 size={14} />
                            Remove (काढा)
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* TOKEN SLIP CONFIRMATION MODAL (Printable!) */}
      {tokenSlip && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: 'var(--green)', display: 'inline-flex', marginBottom: 6 }}>
                <CheckCircle2 size={44} />
              </div>
              <h2 style={{ margin: '0 0 4px 0', color: 'var(--saffron-hover)' }}>
                VMRK-Khalane • Patient Registered! (नोंदणी पूर्ण!)
              </h2>
              <div style={{ fontSize: '0.9rem', color: '#555' }}>
                {tokenSlip.camp?.name} ({tokenSlip.camp?.date})
              </div>
            </div>

            <div className="token-numbers-row">
              <div className="token-box">
                <div className="token-box-label">Main List No. (मुख्य क्र.)</div>
                <div className="token-box-value">#{tokenSlip.patient.mainListNo}</div>
              </div>
              <div className="token-box">
                <div className="token-box-label">Doctor Queue (डॉक्टर रांग)</div>
                <div className="token-box-value">
                  D{tokenSlip.patient.doctorNo} #{tokenSlip.patient.doctorQueueNo}
                </div>
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '12px 14px',
                fontSize: '0.95rem',
                lineHeight: 1.7,
              }}
            >
              <div>
                <strong>Patient (रुग्ण):</strong> {tokenSlip.patient.fullName}
              </div>
              <div>
                <strong>Age / Weight (वय / वजन):</strong> {tokenSlip.patient.age} Yrs / {tokenSlip.patient.weight} kg
              </div>
              <div>
                <strong>Health Issue (त्रास):</strong> {tokenSlip.patient.healthIssue}
              </div>
              <div>
                <strong>Registered At (वेळ):</strong> {formatTime(tokenSlip.patient.registeredAt)}
              </div>
            </div>

            <div className="no-print" style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => window.print()}>
                <Printer size={18} />
                Print (प्रिंट)
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 2 }}
                onClick={() => setTokenSlip(null)}
              >
                OK, Next Patient (पुढील रुग्ण) →
              </button>
            </div>
          </div>
        </div>
      )}

      <EditPatientModal
        patient={editingPatient}
        camp={selectedCamp}
        onClose={() => setEditingPatient(null)}
        onSaved={async () => {
          setEditingPatient(null);
          await Promise.all([loadPatients(), loadCamps()]);
        }}
      />
    </div>
  );
}
