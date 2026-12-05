import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  MapPin,
  Pill,
  RefreshCw,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { api, formatTime } from '../api';

const QUICK_DIAGNOSES = [
  'Viral Fever',
  'Upper Respiratory Infection',
  'Hypertension (High BP)',
  'Diabetes / High Sugar',
  'Osteoarthritis / Joint Pain',
  'Acidity / Gastritis',
  'Allergy / Skin Rash',
  'General Weakness',
  'Refractive / Eye Strain',
];

const QUICK_MEDICINES = [
  'Tab. Paracetamol 500mg (1-0-1 x 3 days)',
  'Tab. Cetirizine 10mg (0-0-1 x 5 days)',
  'Tab. Pantoprazole 40mg (1-0-0 empty stomach x 5 days)',
  'ORS Powder (1 packet in 1L water)',
  'Tab. Vitamin B-Complex (0-1-0 x 10 days)',
  'Tab. Calcium + D3 (0-1-0 x 15 days)',
  'Syrup Cough Expectorant (10ml x 3 times)',
  'Pain Relief Gel (Apply twice daily)',
];

export default function DoctorView({ user }) {
  const [camps, setCamps] = useState([]);
  const [selectedCampId, setSelectedCampId] = useState('');
  const [doctorNo, setDoctorNo] = useState(user?.assignedDoctorNo || 1);

  const [queueData, setQueueData] = useState({
    currentPatient: null,
    waitingList: [],
    completedList: [],
    counts: { total: 0, waiting: 0, completed: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Consultation inputs for current patient
  const [diagnosis, setDiagnosis] = useState('');
  const [suggestedMedicine, setSuggestedMedicine] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');

  // Tab for lower lists: 'waiting' | 'completed'
  const [listTab, setListTab] = useState('waiting');
  // Optional edit modal for checked patient
  const [editingPatient, setEditingPatient] = useState(null);

  const selectedCamp = useMemo(
    () => camps.find((c) => c.id === selectedCampId) || null,
    [camps, selectedCampId]
  );

  const loadCamps = useCallback(async () => {
    try {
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
    }
  }, []);

  const loadDoctorQueue = useCallback(async () => {
    if (!selectedCampId || !doctorNo) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await api.patients.doctorQueue(selectedCampId, doctorNo);
      setQueueData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCampId, doctorNo]);

  useEffect(() => {
    loadCamps();
  }, [loadCamps]);

  useEffect(() => {
    loadDoctorQueue();
  }, [loadDoctorQueue]);

  // Clamp doctorNo if camp has fewer doctors
  useEffect(() => {
    if (selectedCamp && doctorNo > selectedCamp.numberOfDoctors) {
      setDoctorNo(1);
    }
  }, [selectedCamp, doctorNo]);

  // Pre-fill diagnosis from reported healthIssue only if empty when switching patient
  useEffect(() => {
    setDiagnosis('');
    setSuggestedMedicine('');
    setDoctorNotes('');
  }, [queueData.currentPatient?.id]);

  function addDiagnosisTag(tag) {
    if (!diagnosis.trim()) {
      setDiagnosis(tag);
      return;
    }
    const existing = diagnosis
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!existing.some((x) => x.toLowerCase() === tag.toLowerCase())) {
      setDiagnosis([...existing, tag].join(', '));
    }
  }

  function appendMedicine(med) {
    setSuggestedMedicine((prev) => {
      if (!prev.trim()) return med;
      if (prev.includes(med)) return prev;
      return `${prev.trim()}\n${med}`;
    });
  }

  async function handleCompleteCurrent(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const current = queueData.currentPatient;
    if (!current) return;

    if (!diagnosis.trim()) {
      setError('Please enter the Disease / Health Diagnosis.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patients.complete(current.id, {
        diagnosis: diagnosis.trim(),
        suggestedMedicine: suggestedMedicine.trim(),
        doctorNotes: doctorNotes.trim(),
      });

      await loadDoctorQueue();

      if (res.nextPatient) {
        setSuccessMsg(
          `Saved ${current.fullName} (D${current.doctorNo} #${current.doctorQueueNo}). Now showing Next Patient: D${res.nextPatient.doctorNo} #${res.nextPatient.doctorQueueNo} — ${res.nextPatient.fullName}!`
        );
      } else {
        setSuccessMsg(
          `Saved ${current.fullName} (D${current.doctorNo} #${current.doctorQueueNo}). All patients in D${doctorNo} queue are now checked!`
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEditedPatient(e) {
    e.preventDefault();
    if (!editingPatient) return;
    try {
      await api.patients.update(editingPatient.id, {
        diagnosis: editingPatient.diagnosis,
        suggestedMedicine: editingPatient.suggestedMedicine,
      });
      setEditingPatient(null);
      await loadDoctorQueue();
      setSuccessMsg('Updated checked patient details.');
    } catch (err) {
      setError(err.message);
    }
  }

  const doctorNumbers = useMemo(() => {
    if (!selectedCamp) return [1];
    return Array.from({ length: selectedCamp.numberOfDoctors }, (_, i) => i + 1);
  }, [selectedCamp]);

  if (camps.length === 0 && !loading) {
    return (
      <div className="page-container">
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <AlertTriangle size={40} color="var(--saffron)" />
          <h2>No Medical Camp Available</h2>
          <p style={{ color: 'var(--text-muted)' }}>Ask Admin to create an active medical camp first.</p>
        </div>
      </div>
    );
  }

  const current = queueData.currentPatient;

  return (
    <div className="page-container">
      {/* Top Camp & Doctor Station Selector */}
      <div className="card" style={{ marginBottom: '16px', borderLeft: '6px solid var(--saffron)' }}>
        <div className="camp-header-row">
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--saffron-hover)', textTransform: 'uppercase' }}>
              Doctor Consultation Desk
            </div>
            <h2 style={{ margin: '2px 0 6px 0', fontSize: '1.25rem' }}>
              {selectedCamp?.name || 'Select Camp'}
            </h2>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={15} color="var(--saffron)" /> {selectedCamp?.location}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Calendar size={15} color="var(--saffron)" /> {selectedCamp?.date}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Clock size={15} color="var(--amber)" /> Waiting in D{doctorNo}:{' '}
                <strong>{queueData.counts.waiting}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <UserCheck size={15} color="var(--green)" /> Checked in D{doctorNo}:{' '}
                <strong>{queueData.counts.completed}</strong>
              </span>
            </div>
          </div>

          <div className="camp-controls-row">
            <div className="camp-select-box">
              <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: 4 }}>
                Select Camp:
              </label>
              <select
                className="form-select"
                value={selectedCampId}
                onChange={(e) => setSelectedCampId(e.target.value)}
              >
                {camps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.date})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={loadDoctorQueue}
            >
              <RefreshCw size={15} />
              Refresh Queue
            </button>
          </div>
        </div>

        {/* Doctor Number Selector Buttons */}
        <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #eeeeee' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: '8px', color: '#444' }}>
            Your Doctor Station:
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {doctorNumbers.map((num) => {
              const label = selectedCamp?.doctorNames?.[String(num)] || `Doctor ${num}`;
              const waitCount = selectedCamp?.stats?.doctorStats?.[String(num)]?.waiting ?? '';
              return (
                <button
                  key={num}
                  type="button"
                  className={`nav-pill ${doctorNo === num ? 'active' : ''}`}
                  onClick={() => {
                    setDoctorNo(num);
                    setSuccessMsg('');
                    setError('');
                  }}
                >
                  <Stethoscope size={16} />
                  D{num} ({label})
                  {waitCount !== '' && num === doctorNo ? ` • ${queueData.counts.waiting} waiting` : ''}
                </button>
              );
            })}
          </div>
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

      {/* CURRENT PATIENT CHECKUP CARD */}
      <div className="card" style={{ marginBottom: '20px', borderTop: '5px solid var(--saffron)' }}>
        {loading && !current ? (
          <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading next patient in D{doctorNo} queue...
          </div>
        ) : !current ? (
          <div style={{ textAlign: 'center', padding: '36px 20px' }}>
            <CheckCircle2 size={52} color="var(--green)" />
            <h2 style={{ margin: '10px 0 6px 0' }}>All Caught Up in Doctor D{doctorNo} Queue!</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
              No waiting patients right now. Checked patients today: <strong>{queueData.counts.completed}</strong>.
            </p>
            <button type="button" className="btn btn-outline" onClick={loadDoctorQueue}>
              <RefreshCw size={16} />
              Check for New Patients
            </button>
          </div>
        ) : (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                paddingBottom: '14px',
                borderBottom: '2px solid #f0f0f0',
                marginBottom: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: 'var(--saffron)',
                    color: '#ffffff',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    fontSize: '1.35rem',
                    fontWeight: 900,
                  }}
                >
                  Queue: D{current.doctorNo} #{current.doctorQueueNo}
                </span>
                <span className="badge badge-saffron" style={{ fontSize: '0.95rem', padding: '6px 12px' }}>
                  Main List #{current.mainListNo}
                </span>
              </div>

              <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                <Clock size={15} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Registered at: {formatTime(current.registeredAt)}
              </div>
            </div>

            {/* Patient Information Grid */}
            <div className="doctor-info-grid">
              <div className="stat-box">
                <div className="stat-label">Patient Full Name</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 4 }}>{current.fullName}</div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Age &amp; Weight</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 4 }}>
                  {current.age} Yrs &nbsp;/&nbsp; {current.weight} kg
                </div>
              </div>
              <div className="stat-box doctor-issue-box">
                <div className="stat-label">Health Issue (Reported at Registration)</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--saffron-hover)', marginTop: 4 }}>
                  {current.healthIssue}
                </div>
              </div>
            </div>

            {/* Doctor Diagnosis & Medicine Form */}
            <form onSubmit={handleCompleteCurrent}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="doc-diagnosis">
                    Disease / Health Issue Found *
                  </label>
                  <input
                    id="doc-diagnosis"
                    type="text"
                    className="form-input"
                    placeholder="Enter disease / diagnosis (or tap below)"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    required
                  />
                  <div className="chip-list">
                    {QUICK_DIAGNOSES.map((tag) => (
                      <button
                        type="button"
                        key={tag}
                        className="chip-btn"
                        onClick={() => addDiagnosisTag(tag)}
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="doc-medicine">
                    <Pill size={16} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    Suggested Medicine / Prescription (Optional)
                  </label>
                  <textarea
                    id="doc-medicine"
                    rows={4}
                    className="form-textarea"
                    placeholder="Write medicines and dosage if needed (or tap quick medicines below)..."
                    value={suggestedMedicine}
                    onChange={(e) => setSuggestedMedicine(e.target.value)}
                  />
                  <div className="chip-list">
                    {QUICK_MEDICINES.map((med) => (
                      <button
                        type="button"
                        key={med}
                        className="chip-btn"
                        onClick={() => appendMedicine(med)}
                      >
                        + {med.split(' (')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="doc-notes">
                  Additional Advice / Notes (Optional)
                </label>
                <input
                  id="doc-notes"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Drink warm water, review after 5 days..."
                  value={doctorNotes}
                  onChange={(e) => setDoctorNotes(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-success btn-lg"
                style={{ width: '100%', fontSize: '1.12rem', padding: '15px' }}
                disabled={submitting}
              >
                <CheckCircle2 size={22} />
                {submitting ? 'Saving & Loading Next Patient...' : 'DONE — SAVE & CALL NEXT PATIENT'}
                <ArrowRight size={22} />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* LOWER SECTION: WAITING QUEUE & CHECKED LIST FOR THIS DOCTOR */}
      <div className="card">
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <button
            type="button"
            className={`nav-pill ${listTab === 'waiting' ? 'active' : ''}`}
            onClick={() => setListTab('waiting')}
          >
            <ClipboardList size={17} />
            Waiting Queue ({queueData.waitingList.length})
          </button>
          <button
            type="button"
            className={`nav-pill ${listTab === 'completed' ? 'active' : ''}`}
            onClick={() => setListTab('completed')}
          >
            <UserCheck size={17} />
            Checked Patients ({queueData.completedList.length})
          </button>
        </div>

        {listTab === 'waiting' ? (
          <>
            <div className="desktop-only table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Queue No.</th>
                    <th>Main No.</th>
                    <th>Patient Name</th>
                    <th>Age / Weight</th>
                    <th>Health Issue</th>
                    <th>Reg. Time</th>
                  </tr>
                </thead>
                <tbody>
                  {queueData.waitingList.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '20px', color: '#777' }}>
                        No patients waiting in Doctor D{doctorNo} queue.
                      </td>
                    </tr>
                  ) : (
                    queueData.waitingList.map((p, idx) => (
                      <tr
                        key={p.id}
                        style={idx === 0 ? { background: 'var(--saffron-soft)', fontWeight: 600 } : undefined}
                      >
                        <td>
                          <span className="badge badge-saffron">{p.doctorToken}</span>
                          {idx === 0 && (
                            <span style={{ marginLeft: 6, fontSize: '0.78rem', color: 'var(--saffron-hover)' }}>
                              (Now Checking)
                            </span>
                          )}
                        </td>
                        <td>#{p.mainListNo}</td>
                        <td>
                          <strong>{p.fullName}</strong>
                        </td>
                        <td>
                          {p.age} yrs / {p.weight} kg
                        </td>
                        <td>{p.healthIssue}</td>
                        <td>{formatTime(p.registeredAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mobile-only">
              {queueData.waitingList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#777' }}>
                  No patients waiting in Doctor D{doctorNo} queue.
                </div>
              ) : (
                queueData.waitingList.map((p, idx) => (
                  <div key={p.id} className={`mobile-list-card ${idx === 0 ? 'highlight' : ''}`}>
                    <div className="mobile-card-top">
                      <span className="badge badge-saffron">{p.doctorToken}</span>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#555' }}>
                        Main #{p.mainListNo} • {formatTime(p.registeredAt)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{p.fullName}</div>
                    <div style={{ fontSize: '0.86rem', color: '#444', marginTop: 2 }}>
                      {p.age} yrs / {p.weight} kg • {p.healthIssue}
                    </div>
                    {idx === 0 && (
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--saffron-hover)', marginTop: 4 }}>
                        ▶ Now Checking
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <>
            <div className="desktop-only table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Queue No.</th>
                    <th>Main No.</th>
                    <th>Patient Name</th>
                    <th>Diagnosis</th>
                    <th>Suggested Medicine</th>
                    <th>Checked Time</th>
                    <th>Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {queueData.completedList.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '20px', color: '#777' }}>
                        No patients checked yet in D{doctorNo}.
                      </td>
                    </tr>
                  ) : (
                    queueData.completedList.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <span className="badge badge-completed">{p.doctorToken}</span>
                        </td>
                        <td>#{p.mainListNo}</td>
                        <td>
                          <strong>{p.fullName}</strong>
                          <div style={{ fontSize: '0.8rem', color: '#666' }}>
                            {p.age} yrs • {p.weight} kg
                          </div>
                        </td>
                        <td>{p.diagnosis}</td>
                        <td style={{ whiteSpace: 'pre-line' }}>{p.suggestedMedicine}</td>
                        <td>{formatTime(p.checkedAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setEditingPatient({ ...p })}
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
              {queueData.completedList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#777' }}>
                  No patients checked yet in D{doctorNo}.
                </div>
              ) : (
                queueData.completedList.map((p) => (
                  <div key={p.id} className="mobile-list-card">
                    <div className="mobile-card-top">
                      <span className="badge badge-completed">{p.doctorToken}</span>
                      <span style={{ fontSize: '0.8rem', color: '#555' }}>
                        Main #{p.mainListNo} • {formatTime(p.checkedAt)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                      {p.fullName}{' '}
                      <span style={{ fontWeight: 500, fontSize: '0.84rem', color: '#666' }}>
                        ({p.age}y / {p.weight}kg)
                      </span>
                    </div>
                    <div style={{ fontSize: '0.88rem', marginTop: 4 }}>
                      <strong>Diagnosis:</strong> {p.diagnosis}
                    </div>
                    <div style={{ fontSize: '0.88rem', marginTop: 3, whiteSpace: 'pre-line' }}>
                      <strong>Medicine:</strong> {p.suggestedMedicine}
                    </div>
                    <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setEditingPatient({ ...p })}
                      >
                        <Edit3 size={14} />
                        Edit Medicine / Diagnosis
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Edit Checked Patient Modal */}
      {editingPatient && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="card-title">
              Update Consultation — {editingPatient.fullName} ({editingPatient.doctorToken})
            </h3>
            <form onSubmit={handleSaveEditedPatient}>
              <div className="form-group">
                <label className="form-label">Disease / Diagnosis</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingPatient.diagnosis}
                  onChange={(e) => setEditingPatient({ ...editingPatient, diagnosis: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Suggested Medicine (Optional)</label>
                <textarea
                  rows={4}
                  className="form-textarea"
                  value={editingPatient.suggestedMedicine}
                  onChange={(e) =>
                    setEditingPatient({ ...editingPatient, suggestedMedicine: e.target.value })
                  }
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingPatient(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
