const express = require('express');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

// List all users
router.get('/', async (_req, res) => {
  try {
    const users = await User.find().sort({ role: 1, createdAt: -1 });
    return res.json({ users: users.map((u) => u.toSafeJSON()) });
  } catch (err) {
    console.error('List users error:', err);
    return res.status(500).json({ error: 'Failed to load users.' });
  }
});

// Create user (registration, doctor, or admin)
router.post('/', async (req, res) => {
  try {
    const { username, password, fullName, role, assignedDoctorNo } = req.body || {};
    if (!username || !password || !fullName || !role) {
      return res.status(400).json({
        error: 'Username, password, full name, and role are required.',
      });
    }

    if (!['admin', 'registration', 'doctor'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role selected.' });
    }

    const cleanUsername = String(username).trim().toLowerCase();
    if (cleanUsername.length < 2) {
      return res.status(400).json({ error: 'Username must be at least 2 characters.' });
    }

    if (String(password).length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
    }

    const existing = await User.findOne({ username: cleanUsername });
    if (existing) {
      return res.status(409).json({ error: `Username "${cleanUsername}" is already taken.` });
    }

    let docNo = null;
    if (role === 'doctor' && assignedDoctorNo !== undefined && assignedDoctorNo !== null && assignedDoctorNo !== '') {
      const parsed = Number(assignedDoctorNo);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
        return res.status(400).json({ error: 'Assigned Doctor No. must be between 1 and 50.' });
      }
      docNo = parsed;
    }

    const passwordHash = await User.hashPassword(String(password));
    const user = await User.create({
      username: cleanUsername,
      passwordHash,
      fullName: String(fullName).trim(),
      role,
      assignedDoctorNo: docNo,
    });

    return res.status(201).json({ user: user.toSafeJSON() });
  } catch (err) {
    console.error('Create user error:', err);
    return res.status(500).json({ error: 'Failed to create user.' });
  }
});

// Update user (fullName, assignedDoctorNo, or reset password)
router.patch('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const { fullName, password, assignedDoctorNo } = req.body || {};
    if (fullName !== undefined && String(fullName).trim()) {
      user.fullName = String(fullName).trim();
    }
    if (password !== undefined && String(password).length > 0) {
      if (String(password).length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters.' });
      }
      user.passwordHash = await User.hashPassword(String(password));
    }
    if (user.role === 'doctor' && assignedDoctorNo !== undefined) {
      if (assignedDoctorNo === null || assignedDoctorNo === '') {
        user.assignedDoctorNo = null;
      } else {
        const parsed = Number(assignedDoctorNo);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
          return res.status(400).json({ error: 'Assigned Doctor No. must be between 1 and 50.' });
        }
        user.assignedDoctorNo = parsed;
      }
    }

    await user.save();
    return res.json({ user: user.toSafeJSON() });
  } catch (err) {
    console.error('Update user error:', err);
    return res.status(500).json({ error: 'Failed to update user.' });
  }
});

// Delete user
router.delete('/:id', async (req, res) => {
  try {
    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    }

    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({ ok: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Delete user error:', err);
    return res.status(500).json({ error: 'Failed to delete user.' });
  }
});

module.exports = router;
