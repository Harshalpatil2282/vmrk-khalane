const mongoose = require('mongoose');
const express = require('express');
const Camp = require('../models/Camp');
const Patient = require('../models/Patient');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Keeps camp mainCounter and per-doctor doctorCounters synced to current max (or 0 when empty)
async function syncCampCounters(campId) {
  const objectCampId = typeof campId === 'string' ? new mongoose.Types.ObjectId(campId) : campId;
  const rows = await Patient.aggregate([
    { $match: { campId: objectCampId } },
    {
      $group: {
        _id: '$doctorNo',
        maxDocNo: { $max: '$doctorQueueNo' },
        maxMainNo: { $max: '$mainListNo' },
      },
    },
  ]);

  let mainCounter = 0;
  const doctorCounters = {};
  for (const r of rows) {
    if (r.maxMainNo > mainCounter) mainCounter = r.maxMainNo;
    doctorCounters[String(r._id)] = r.maxDocNo;
  }

  await Camp.updateOne(
    { _id: objectCampId },
    { $set: { mainCounter, doctorCounters } }
  );
  return { mainCounter, doctorCounters };
}

function serializePatient(p) {
  return {
    id: p._id,
    campId: p.campId,
    fName: p.fName,
    middleName: p.middleName || '',
    lastName: p.lastName,
    fullName: [p.fName, p.middleName, p.lastName].filter(Boolean).join(' '),
    age: p.age,
    weight: p.weight,
    healthIssue: p.healthIssue,
    doctorNo: p.doctorNo,
    mainListNo: p.mainListNo,
    doctorQueueNo: p.doctorQueueNo,
    doctorToken: `D${p.doctorNo} #${p.doctorQueueNo}`,
    status: p.status,
    diagnosis: p.diagnosis || '',
    suggestedMedicine: p.suggestedMedicine || '',
    doctorNotes: p.doctorNotes || '',
    registeredBy: p.registeredBy || '',
    checkedBy: p.checkedBy || '',
    registeredAt: p.registeredAt,
    checkedAt: p.checkedAt,
  };
}

// List patients for a camp (optionally filtered by doctorNo, status, search)
router.get('/', requireAuth, async (req, res) => {
  try {
    const { campId, doctorNo, status, search } = req.query;
    if (!campId) {
      return res.status(400).json({ error: 'campId query parameter is required.' });
    }

    const filter = { campId };
    if (doctorNo !== undefined && doctorNo !== '' && doctorNo !== 'all') {
      filter.doctorNo = Number(doctorNo);
    }
    if (status && ['waiting', 'completed'].includes(status)) {
      filter.status = status;
    }

    const patients = await Patient.find(filter).sort({ mainListNo: 1 });
    let list = patients.map(serializePatient);

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          String(p.mainListNo).includes(q) ||
          String(p.doctorQueueNo).includes(q) ||
          p.doctorToken.toLowerCase().includes(q) ||
          p.healthIssue.toLowerCase().includes(q)
      );
    }

    return res.json({ patients: list });
  } catch (err) {
    console.error('List patients error:', err);
    return res.status(500).json({ error: 'Failed to load patients.' });
  }
});

// Doctor Queue endpoint: current waiting patient, waiting list, completed list
router.get('/doctor-queue', requireAuth, async (req, res) => {
  try {
    const { campId, doctorNo } = req.query;
    if (!campId || !doctorNo) {
      return res.status(400).json({ error: 'campId and doctorNo are required.' });
    }

    const docNo = Number(doctorNo);
    if (!Number.isInteger(docNo) || docNo < 1) {
      return res.status(400).json({ error: 'Invalid doctorNo.' });
    }

    const allForDoctor = await Patient.find({ campId, doctorNo: docNo }).sort({ doctorQueueNo: 1 });
    const waitingList = allForDoctor.filter((p) => p.status === 'waiting').map(serializePatient);
    const completedList = allForDoctor
      .filter((p) => p.status === 'completed')
      .sort((a, b) => new Date(b.checkedAt || 0) - new Date(a.checkedAt || 0))
      .map(serializePatient);

    return res.json({
      doctorNo: docNo,
      currentPatient: waitingList.length > 0 ? waitingList[0] : null,
      waitingList,
      completedList,
      counts: {
        total: allForDoctor.length,
        waiting: waitingList.length,
        completed: completedList.length,
      },
    });
  } catch (err) {
    console.error('Doctor queue error:', err);
    return res.status(500).json({ error: 'Failed to load doctor queue.' });
  }
});

// Register a new patient inside a specific camp with atomic mainListNo and doctorQueueNo
router.post('/', requireAuth, requireRole('admin', 'registration'), async (req, res) => {
  try {
    const { campId, fName, middleName, lastName, age, weight, healthIssue, doctorNo } = req.body || {};

    if (!campId) {
      return res.status(400).json({ error: 'Please select a camp first.' });
    }
    if (!fName || !String(fName).trim()) {
      return res.status(400).json({ error: 'Patient First Name is required.' });
    }
    if (!lastName || !String(lastName).trim()) {
      return res.status(400).json({ error: 'Patient Last Name is required.' });
    }

    const parsedAge = Number(age);
    if (age === '' || age === undefined || age === null || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      return res.status(400).json({ error: 'Age must be between 0 and 120.' });
    }

    const parsedWeight = Number(weight);
    if (
      weight === '' ||
      weight === undefined ||
      weight === null ||
      Number.isNaN(parsedWeight) ||
      parsedWeight < 0 ||
      parsedWeight > 120
    ) {
      return res.status(400).json({ error: 'Weight must be between 0 and 120 kg.' });
    }

    if (!healthIssue || !String(healthIssue).trim()) {
      return res.status(400).json({ error: 'Please enter or select the health issue.' });
    }

    const parsedDoctorNo = Number(doctorNo);
    const campCheck = await Camp.findById(campId);
    if (!campCheck) {
      return res.status(404).json({ error: 'Selected camp not found.' });
    }
    if (!Number.isInteger(parsedDoctorNo) || parsedDoctorNo < 1 || parsedDoctorNo > campCheck.numberOfDoctors) {
      return res.status(400).json({
        error: `Please select a valid Doctor No. between 1 and ${campCheck.numberOfDoctors}.`,
      });
    }

    // Self-heal stale counters if all patients (or all patients for this doctor) were previously deleted
    const hasAnyPatients = await Patient.exists({ campId: campCheck._id });
    if (!hasAnyPatients) {
      await Camp.updateOne(
        { _id: campCheck._id },
        { $set: { mainCounter: 0, doctorCounters: {} } }
      );
    } else {
      const hasDocPatients = await Patient.exists({ campId: campCheck._id, doctorNo: parsedDoctorNo });
      if (!hasDocPatients && campCheck.doctorCounters?.get(String(parsedDoctorNo)) > 0) {
        await Camp.updateOne(
          { _id: campCheck._id },
          { $set: { [`doctorCounters.${parsedDoctorNo}`]: 0 } }
        );
      }
    }

    // Atomically increment both the camp main list counter and the selected doctor's queue counter
    const updatedCamp = await Camp.findOneAndUpdate(
      { _id: campId },
      {
        $inc: {
          mainCounter: 1,
          [`doctorCounters.${parsedDoctorNo}`]: 1,
        },
      },
      { new: true }
    );

    const mainListNo = updatedCamp.mainCounter;
    const doctorQueueNo = updatedCamp.doctorCounters.get(String(parsedDoctorNo));

    const patient = await Patient.create({
      campId,
      fName: String(fName).trim(),
      middleName: middleName ? String(middleName).trim() : '',
      lastName: String(lastName).trim(),
      age: Math.round(parsedAge),
      weight: Math.round(parsedWeight * 10) / 10,
      healthIssue: String(healthIssue).trim(),
      doctorNo: parsedDoctorNo,
      mainListNo,
      doctorQueueNo,
      status: 'waiting',
      registeredBy: req.user.fullName || req.user.username,
      registeredAt: new Date(),
    });

    return res.status(201).json({ patient: serializePatient(patient) });
  } catch (err) {
    console.error('Register patient error:', err);
    return res.status(500).json({ error: 'Failed to register patient.' });
  }
});

// Doctor completes consultation and automatically gets next waiting patient in queue
router.patch('/:id/complete', requireAuth, requireRole('admin', 'doctor'), async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const { diagnosis, suggestedMedicine, doctorNotes } = req.body || {};
    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({ error: 'Please enter the disease / diagnosis before completing.' });
    }

    patient.diagnosis = String(diagnosis).trim();
    patient.suggestedMedicine = suggestedMedicine ? String(suggestedMedicine).trim() : '';
    patient.doctorNotes = doctorNotes ? String(doctorNotes).trim() : '';
    patient.status = 'completed';
    patient.checkedBy = req.user.fullName || req.user.username;
    if (!patient.checkedAt) {
      patient.checkedAt = new Date();
    }

    await patient.save();

    // Find next waiting patient in the same camp and doctor queue
    const nextPatientDoc = await Patient.findOne({
      campId: patient.campId,
      doctorNo: patient.doctorNo,
      status: 'waiting',
    }).sort({ doctorQueueNo: 1 });

    return res.json({
      patient: serializePatient(patient),
      nextPatient: nextPatientDoc ? serializePatient(nextPatientDoc) : null,
    });
  } catch (err) {
    console.error('Complete patient error:', err);
    return res.status(500).json({ error: 'Failed to save doctor consultation.' });
  }
});

// Update patient details, doctor queue reassignment, or prescription
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const {
      fName,
      middleName,
      lastName,
      age,
      weight,
      healthIssue,
      doctorNo,
      diagnosis,
      suggestedMedicine,
      status,
    } = req.body || {};

    const editingPatientInfo =
      fName !== undefined ||
      middleName !== undefined ||
      lastName !== undefined ||
      age !== undefined ||
      weight !== undefined ||
      healthIssue !== undefined ||
      doctorNo !== undefined;

    if (editingPatientInfo && !['admin', 'registration'].includes(req.user.role)) {
      return res.status(403).json({
        error: 'Only Admin or Registration staff can update patient registration details.',
      });
    }

    if (fName !== undefined) {
      if (!String(fName).trim()) {
        return res.status(400).json({ error: 'Patient First Name cannot be empty.' });
      }
      patient.fName = String(fName).trim();
    }
    if (middleName !== undefined) patient.middleName = String(middleName).trim();
    if (lastName !== undefined) {
      if (!String(lastName).trim()) {
        return res.status(400).json({ error: 'Patient Last Name cannot be empty.' });
      }
      patient.lastName = String(lastName).trim();
    }

    if (age !== undefined) {
      const parsedAge = Number(age);
      if (age === '' || age === null || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
        return res.status(400).json({ error: 'Age must be between 0 and 120.' });
      }
      patient.age = Math.round(parsedAge);
    }

    if (weight !== undefined) {
      const parsedWeight = Number(weight);
      if (weight === '' || weight === null || Number.isNaN(parsedWeight) || parsedWeight < 0 || parsedWeight > 120) {
        return res.status(400).json({ error: 'Weight must be between 0 and 120 kg.' });
      }
      patient.weight = Math.round(parsedWeight * 10) / 10;
    }

    if (healthIssue !== undefined) {
      if (!String(healthIssue).trim()) {
        return res.status(400).json({ error: 'Health Issue cannot be empty.' });
      }
      patient.healthIssue = String(healthIssue).trim();
    }

    // Only admin or registration can reassign a patient to a different doctor queue
    let doctorReassigned = false;
    if (doctorNo !== undefined && Number(doctorNo) !== patient.doctorNo) {
      if (!['admin', 'registration'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Only Admin or Registration staff can change Doctor Queue.' });
      }
      const parsedDoctorNo = Number(doctorNo);
      const camp = await Camp.findById(patient.campId);
      if (!camp) {
        return res.status(404).json({ error: 'Camp not found.' });
      }
      if (!Number.isInteger(parsedDoctorNo) || parsedDoctorNo < 1 || parsedDoctorNo > camp.numberOfDoctors) {
        return res.status(400).json({
          error: `Doctor No. must be between 1 and ${camp.numberOfDoctors}.`,
        });
      }
      const hasTargetDocPatients = await Patient.exists({ campId: patient.campId, doctorNo: parsedDoctorNo });
      if (!hasTargetDocPatients && camp.doctorCounters?.get(String(parsedDoctorNo)) > 0) {
        await Camp.updateOne(
          { _id: patient.campId },
          { $set: { [`doctorCounters.${parsedDoctorNo}`]: 0 } }
        );
      }
      const updatedCamp = await Camp.findOneAndUpdate(
        { _id: patient.campId },
        { $inc: { [`doctorCounters.${parsedDoctorNo}`]: 1 } },
        { new: true }
      );
      patient.doctorNo = parsedDoctorNo;
      patient.doctorQueueNo = updatedCamp.doctorCounters.get(String(parsedDoctorNo));
      doctorReassigned = true;
    }

    if (diagnosis !== undefined) patient.diagnosis = String(diagnosis).trim();
    if (suggestedMedicine !== undefined) patient.suggestedMedicine = String(suggestedMedicine).trim();
    if (status && ['waiting', 'completed'].includes(status)) {
      patient.status = status;
    }

    await patient.save();
    if (doctorReassigned) {
      await syncCampCounters(patient.campId);
    }
    return res.json({ patient: serializePatient(patient) });
  } catch (err) {
    console.error('Update patient error:', err);
    return res.status(500).json({ error: 'Failed to update patient.' });
  }
});

// Delete patient entry (Admin or Registration) and sync/reset camp queue counters
router.delete('/:id', requireAuth, requireRole('admin', 'registration'), async (req, res) => {
  try {
    const deleted = await Patient.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Patient not found.' });
    }
    await syncCampCounters(deleted.campId);
    return res.json({ ok: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Delete patient error:', err);
    return res.status(500).json({ error: 'Failed to delete patient.' });
  }
});

module.exports = router;
