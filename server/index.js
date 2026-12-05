const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const connectDB = require('./config/db');
const User = require('./models/User');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const campRoutes = require('./routes/camps');
const patientRoutes = require('./routes/patients');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health check for deployment platforms
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'VMRK-Khalane Medical Camp' });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/camps', campRoutes);
app.use('/api/patients', patientRoutes);

// Serve built React frontend when available
const clientDistDir = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

async function ensureDefaultAdmin() {
  const adminCount = await User.countDocuments({ role: 'admin' });
  if (adminCount === 0) {
    const username = (process.env.DEFAULT_ADMIN_USER || 'admin').toLowerCase();
    const password = process.env.DEFAULT_ADMIN_PASS || 'admin123';
    const passwordHash = await User.hashPassword(password);
    await User.create({
      username,
      passwordHash,
      fullName: 'Camp Administrator',
      role: 'admin',
    });
    console.log(`Default admin created -> username: "${username}", password: "${password}"`);
  }
}

async function startServer() {
  await connectDB();
  await ensureDefaultAdmin();

  const HOST = process.env.HOST || '0.0.0.0';
  app.listen(PORT, HOST, () => {
    console.log(`VMRK-Khalane server running:`);
    console.log(`  Local:   http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const ifaces of Object.values(nets)) {
      for (const net of ifaces || []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`  Mobile / Wi-Fi: http://${net.address}:${PORT}`);
        }
      }
    }
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer, ensureDefaultAdmin };
