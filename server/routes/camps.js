const express = require('express');
const Camp = require('../models/Camp');
const Patient = require('../models/Patient');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDateTime(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function serializeCamp(campDoc, stats) {
  const obj = campDoc.toObject({ flattenMaps: true });
  return {
    id: obj._id,
    name: obj.name,
    location: obj.location,
    date: obj.date,
    numberOfDoctors: obj.numberOfDoctors,
    doctorNames: obj.doctorNames || {},
    description: obj.description || '',
    organizer: obj.organizer || 'VMRK-Khalane',
    isActive: obj.isActive,
    mainCounter: obj.mainCounter || 0,
    createdAt: obj.createdAt,
    stats: stats || {
      totalPatients: 0,
      waitingCount: 0,
      completedCount: 0,
      doctorStats: {},
    },
  };
}

// Get all camps with live patient statistics
router.get('/', requireAuth, async (_req, res) => {
  try {
    const camps = await Camp.find().sort({ isActive: -1, date: -1, createdAt: -1 });
    const agg = await Patient.aggregate([
      {
        $group: {
          _id: { campId: '$campId', doctorNo: '$doctorNo', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const statsByCamp = new Map();
    for (const row of agg) {
      const cId = String(row._id.campId);
      if (!statsByCamp.has(cId)) {
        statsByCamp.set(cId, {
          totalPatients: 0,
          waitingCount: 0,
          completedCount: 0,
          doctorStats: {},
        });
      }
      const entry = statsByCamp.get(cId);
      const docKey = String(row._id.doctorNo);
      if (!entry.doctorStats[docKey]) {
        entry.doctorStats[docKey] = { total: 0, waiting: 0, completed: 0 };
      }
      entry.totalPatients += row.count;
      entry.doctorStats[docKey].total += row.count;
      if (row._id.status === 'waiting') {
        entry.waitingCount += row.count;
        entry.doctorStats[docKey].waiting += row.count;
      } else if (row._id.status === 'completed') {
        entry.completedCount += row.count;
        entry.doctorStats[docKey].completed += row.count;
      }
    }

    const result = camps.map((c) => serializeCamp(c, statsByCamp.get(String(c._id))));
    return res.json({ camps: result });
  } catch (err) {
    console.error('List camps error:', err);
    return res.status(500).json({ error: 'Failed to load camps.' });
  }
});

// Get single camp details with stats
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const camp = await Camp.findById(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Camp not found.' });
    }
    const patients = await Patient.find({ campId: camp._id }).select('doctorNo status');
    const stats = {
      totalPatients: patients.length,
      waitingCount: 0,
      completedCount: 0,
      doctorStats: {},
    };
    for (const p of patients) {
      const docKey = String(p.doctorNo);
      if (!stats.doctorStats[docKey]) {
        stats.doctorStats[docKey] = { total: 0, waiting: 0, completed: 0 };
      }
      stats.doctorStats[docKey].total += 1;
      if (p.status === 'waiting') {
        stats.waitingCount += 1;
        stats.doctorStats[docKey].waiting += 1;
      } else {
        stats.completedCount += 1;
        stats.doctorStats[docKey].completed += 1;
      }
    }
    return res.json({ camp: serializeCamp(camp, stats) });
  } catch (err) {
    console.error('Get camp error:', err);
    return res.status(500).json({ error: 'Failed to load camp details.' });
  }
});

// Admin: Create camp
router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const {
      name,
      location,
      date,
      numberOfDoctors,
      doctorNames,
      description,
      organizer,
      isActive,
    } = req.body || {};

    if (!name || !location || !date) {
      return res.status(400).json({
        error: 'Camp name, location, and date are required.',
      });
    }

    const docCount = Number(numberOfDoctors || 2);
    if (!Number.isInteger(docCount) || docCount < 1 || docCount > 20) {
      return res.status(400).json({
        error: 'Number of doctors must be a whole number between 1 and 20.',
      });
    }

    const sanitizedDoctorNames = {};
    if (doctorNames && typeof doctorNames === 'object') {
      for (const [k, v] of Object.entries(doctorNames)) {
        if (v && String(v).trim()) {
          sanitizedDoctorNames[String(k)] = String(v).trim();
        }
      }
    }

    const camp = await Camp.create({
      name: String(name).trim(),
      location: String(location).trim(),
      date: String(date).trim(),
      numberOfDoctors: docCount,
      doctorNames: sanitizedDoctorNames,
      description: description ? String(description).trim() : '',
      organizer: organizer && String(organizer).trim() ? String(organizer).trim() : 'VMRK-Khalane',
      isActive: isActive === undefined ? true : Boolean(isActive),
      createdBy: req.user._id,
    });

    return res.status(201).json({ camp: serializeCamp(camp) });
  } catch (err) {
    console.error('Create camp error:', err);
    return res.status(500).json({ error: 'Failed to create camp.' });
  }
});

// Admin: Update camp
router.patch('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const camp = await Camp.findById(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Camp not found.' });
    }

    const {
      name,
      location,
      date,
      numberOfDoctors,
      doctorNames,
      description,
      organizer,
      isActive,
    } = req.body || {};

    if (name !== undefined && String(name).trim()) camp.name = String(name).trim();
    if (location !== undefined && String(location).trim()) camp.location = String(location).trim();
    if (date !== undefined && String(date).trim()) camp.date = String(date).trim();
    if (description !== undefined) camp.description = String(description).trim();
    if (organizer !== undefined && String(organizer).trim()) camp.organizer = String(organizer).trim();
    if (isActive !== undefined) camp.isActive = Boolean(isActive);

    if (numberOfDoctors !== undefined) {
      const docCount = Number(numberOfDoctors);
      if (!Number.isInteger(docCount) || docCount < 1 || docCount > 20) {
        return res.status(400).json({
          error: 'Number of doctors must be between 1 and 20.',
        });
      }
      camp.numberOfDoctors = docCount;
    }

    if (doctorNames && typeof doctorNames === 'object') {
      const cleaned = {};
      for (const [k, v] of Object.entries(doctorNames)) {
        if (v && String(v).trim()) cleaned[String(k)] = String(v).trim();
      }
      camp.doctorNames = cleaned;
    }

    await camp.save();
    return res.json({ camp: serializeCamp(camp) });
  } catch (err) {
    console.error('Update camp error:', err);
    return res.status(500).json({ error: 'Failed to update camp.' });
  }
});

// Admin: Delete camp and its patients
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const camp = await Camp.findByIdAndDelete(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Camp not found.' });
    }
    const deletedPatients = await Patient.deleteMany({ campId: camp._id });
    return res.json({
      ok: true,
      deletedCampId: req.params.id,
      deletedPatientsCount: deletedPatients.deletedCount || 0,
    });
  } catch (err) {
    console.error('Delete camp error:', err);
    return res.status(500).json({ error: 'Failed to delete camp.' });
  }
});

// Admin: Download patient list CSV with Camp Details on heading
router.get('/:id/export', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const camp = await Camp.findById(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Camp not found.' });
    }

    const patients = await Patient.find({ campId: camp._id }).sort({ mainListNo: 1 });
    const waitingCount = patients.filter((p) => p.status === 'waiting').length;
    const completedCount = patients.filter((p) => p.status === 'completed').length;

    const lines = [
      ['VMRK-Khalane Medical Camp - Patient List Report'].map(csvEscape).join(','),
      ['Organizer', camp.organizer || 'VMRK-Khalane', 'Camp Name', camp.name].map(csvEscape).join(','),
      ['Location', camp.location, 'Camp Date', camp.date].map(csvEscape).join(','),
      [
        'No. of Doctors',
        camp.numberOfDoctors,
        'Total Patients',
        patients.length,
        'Checked',
        completedCount,
        'Waiting',
        waitingCount,
      ]
        .map(csvEscape)
        .join(','),
      ['Camp Details / Notes', camp.description || '-', 'Report Downloaded', formatDateTime(new Date())]
        .map(csvEscape)
        .join(','),
      '',
      [
        'Main List No',
        'Doctor Queue',
        'Doctor Queue No',
        'First Name',
        'Middle Name',
        'Last Name',
        'Full Name',
        'Age',
        'Weight (kg)',
        'Health Issue (Registration)',
        'Status',
        'Diagnosis / Disease (Doctor)',
        'Suggested Medicine',
        'Registration Time',
        'Checked Time',
        'Registered By',
        'Checked By',
      ]
        .map(csvEscape)
        .join(','),
    ];

    for (const p of patients) {
      const fullName = [p.fName, p.middleName, p.lastName].filter(Boolean).join(' ');
      const doctorName = camp.doctorNames?.get(String(p.doctorNo));
      const docLabel = doctorName ? `D${p.doctorNo} (${doctorName})` : `D${p.doctorNo}`;

      lines.push(
        [
          p.mainListNo,
          docLabel,
          `D${p.doctorNo}-${p.doctorQueueNo}`,
          p.fName,
          p.middleName || '',
          p.lastName,
          fullName,
          p.age,
          p.weight,
          p.healthIssue,
          p.status === 'completed' ? 'Checked' : 'Waiting',
          p.diagnosis || '',
          p.suggestedMedicine || '',
          formatDateTime(p.registeredAt),
          formatDateTime(p.checkedAt),
          p.registeredBy || '',
          p.checkedBy || '',
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    const safeFileName = camp.name.replace(/[^a-z0-9-_]+/gi, '_').replace(/^_+|_+$/g, '') || 'camp';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}_patients_${camp.date}.csv"`);
    // UTF-8 BOM ensures Excel opens unicode properly
    return res.send('\uFEFF' + lines.join('\r\n'));
  } catch (err) {
    console.error('Export camp CSV error:', err);
    return res.status(500).json({ error: 'Failed to export patient list.' });
  }
});

module.exports = router;
