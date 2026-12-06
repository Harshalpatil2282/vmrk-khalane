import React, { useEffect, useState } from 'react';
import { AlertTriangle, Minus, Plus, Save, X } from 'lucide-react';
import { api } from '../api';
import { COMMON_HEALTH_ISSUES, isTagSelected, toggleCommaTag } from '../constants/medicalOptions';

export default function EditPatientModal({ patient, camp, onClose, onSaved }) {
  const [fName, setFName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState(60);
  const [healthIssue, setHealthIssue] = useState('');
  const [doctorNo, setDoctorNo] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!patient) return;
    setFName(patient.fName || '');
    setMiddleName(patient.middleName || '');
    setLastName(patient.lastName || '');
    setAge(patient.age ?? '');
    setWeight(patient.weight ?? 60);
    setHealthIssue(patient.healthIssue || '');
    setDoctorNo(patient.doctorNo || 1);
    setError('');
  }, [patient]);

  if (!patient) return null;

  const maxDoctors = camp?.numberOfDoctors || Math.max(1, patient.doctorNo || 1);

  function adjustWeight(delta) {
    setWeight((prev) => {
      const next = Math.min(120, Math.max(0, Number(prev || 0) + delta));
      return Math.round(next * 10) / 10;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!fName.trim() || !lastName.trim()) {
      setError('First Name and Last Name are required. (पहिले नाव व आडनाव आवश्यक आहे.)');
      return;
    }
    const parsedAge = Number(age);
    if (age === '' || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      setError('Age must be between 0 and 120. (वय ० ते १२० दरम्यान असावे.)');
      return;
    }
    const parsedWeight = Number(weight);
    if (weight === '' || Number.isNaN(parsedWeight) || parsedWeight < 0 || parsedWeight > 120) {
      setError('Weight must be between 0 and 120 kg. (वजन ० ते १२० किलो दरम्यान असावे.)');
      return;
    }
    if (!healthIssue.trim()) {
      setError('Health Issue is required. (आरोग्य समस्या आवश्यक आहे.)');
      return;
    }

    try {
      setSaving(true);
      const res = await api.patients.update(patient.id, {
        fName: fName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        age: parsedAge,
        weight: parsedWeight,
        healthIssue: healthIssue.trim(),
        doctorNo: Number(doctorNo),
      });
      onSaved(res.patient);
    } catch (err) {
      setError(err.message || 'Failed to update patient.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
      <div className="modal-box">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '12px',
          }}
        >
          <div>
            <h2 className="card-title" style={{ margin: 0, color: 'var(--saffron-hover)' }}>
              Edit Patient Info • रुग्ण माहिती बदला
            </h2>
            <div style={{ fontSize: '0.84rem', color: '#555', marginTop: 2 }}>
              Main #{patient.mainListNo} • Token: <strong>{patient.doctorToken}</strong>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="alert-blush" role="alert">
            <AlertTriangle size={18} color="#ca8a04" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">First Name * (पहिले नाव *)</label>
            <input
              type="text"
              className="form-input"
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              required
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Middle Name (मधले नाव)</label>
              <input
                type="text"
                className="form-input"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Last Name * (आडनाव *)</label>
              <input
                type="text"
                className="form-input"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Age * (वय: ०–१२०)</label>
              <input
                type="number"
                min={0}
                max={120}
                className="form-input"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Weight * (वजन: ०–१२० kg)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => adjustWeight(-1)}
                  aria-label="Decrease weight"
                  style={{ minWidth: '42px', minHeight: '44px', padding: '8px' }}
                >
                  <Minus size={16} />
                </button>
                <input
                  type="number"
                  min={0}
                  max={120}
                  step="0.5"
                  className="form-input"
                  style={{ textAlign: 'center', fontWeight: 700 }}
                  value={weight}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') setWeight('');
                    else setWeight(Math.min(120, Math.max(0, Number(val))));
                  }}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => adjustWeight(1)}
                  aria-label="Increase weight"
                  style={{ minWidth: '42px', minHeight: '44px', padding: '8px' }}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '-4px' }}>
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
          </div>

          <div className="form-group">
            <label className="form-label">Health Issue * (आरोग्य समस्या / त्रास *)</label>
            <input
              type="text"
              className="form-input"
              value={healthIssue}
              onChange={(e) => setHealthIssue(e.target.value)}
              required
            />
            <div className="chip-list" style={{ maxHeight: '130px', overflowY: 'auto' }}>
              {COMMON_HEALTH_ISSUES.map((issue) => (
                <button
                  type="button"
                  key={issue}
                  className={`chip-btn ${isTagSelected(healthIssue, issue) ? 'selected' : ''}`}
                  onClick={() => setHealthIssue((prev) => toggleCommaTag(prev, issue))}
                >
                  {issue}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Doctor Queue (डॉक्टर रांग बदला)</label>
            <select
              className="form-select"
              value={doctorNo}
              onChange={(e) => setDoctorNo(Number(e.target.value))}
            >
              {Array.from({ length: maxDoctors }, (_, i) => i + 1).map((n) => {
                const name = camp?.doctorNames?.[String(n)];
                return (
                  <option key={n} value={n}>
                    D{n}
                    {name ? ` (${name})` : ''}
                    {n === patient.doctorNo ? ' — Current' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '14px' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel (रद्द)
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? 'Saving...' : 'Save (जतन करा)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
