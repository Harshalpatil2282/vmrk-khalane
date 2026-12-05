require('dotenv').config();
const connectDB = require('./config/db');
const User = require('./models/User');
const Camp = require('./models/Camp');
const Patient = require('./models/Patient');

async function seedDatabase() {
  await connectDB();

  // 1. Ensure default admin exists
  const adminUser = (process.env.DEFAULT_ADMIN_USER || 'admin').toLowerCase();
  const adminPass = process.env.DEFAULT_ADMIN_PASS || 'admin123';

  let admin = await User.findOne({ username: adminUser });
  if (!admin) {
    admin = await User.create({
      username: adminUser,
      passwordHash: await User.hashPassword(adminPass),
      fullName: 'Camp Administrator',
      role: 'admin',
    });
    console.log(`Created admin user: ${adminUser}`);
  }

  // 2. Ensure sample registration & doctor users exist if none exist
  const regExists = await User.findOne({ role: 'registration' });
  if (!regExists) {
    await User.create({
      username: 'reg1',
      passwordHash: await User.hashPassword('reg123'),
      fullName: 'Seva Registration Desk 1',
      role: 'registration',
    });
    console.log('Created sample registration user: reg1 / reg123');
  }

  const doc1Exists = await User.findOne({ username: 'doc1' });
  if (!doc1Exists) {
    await User.create({
      username: 'doc1',
      passwordHash: await User.hashPassword('doc123'),
      fullName: 'Dr. Harpreet Singh',
      role: 'doctor',
      assignedDoctorNo: 1,
    });
    console.log('Created sample doctor user: doc1 / doc123 (D1)');
  }

  const doc2Exists = await User.findOne({ username: 'doc2' });
  if (!doc2Exists) {
    await User.create({
      username: 'doc2',
      passwordHash: await User.hashPassword('doc123'),
      fullName: 'Dr. Meera Devi',
      role: 'doctor',
      assignedDoctorNo: 2,
    });
    console.log('Created sample doctor user: doc2 / doc123 (D2)');
  }

  // 3. Create sample active camp if no camps exist
  const campCount = await Camp.countDocuments();
  if (campCount === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const camp = await Camp.create({
      name: 'VMRK-Khalane Free Medical Camp',
      location: 'Khalane Manav Kendra Hall',
      date: today,
      numberOfDoctors: 3,
      doctorNames: {
        1: 'Dr. Harpreet Singh',
        2: 'Dr. Meera Devi',
        3: 'Dr. Rajesh Kumar',
      },
      description: 'Free general health checkup, BP/Sugar screening, and medicine distribution.',
      organizer: 'VMRK-Khalane',
      isActive: true,
      mainCounter: 3,
      doctorCounters: { 1: 2, 2: 1, 3: 0 },
      createdBy: admin._id,
    });

    await Patient.insertMany([
      {
        campId: camp._id,
        fName: 'Ramesh',
        middleName: 'Kumar',
        lastName: 'Patel',
        age: 48,
        weight: 68,
        healthIssue: 'Fever & Body Ache',
        doctorNo: 1,
        mainListNo: 1,
        doctorQueueNo: 1,
        status: 'waiting',
        registeredBy: 'Seva Registration Desk 1',
      },
      {
        campId: camp._id,
        fName: 'Sunita',
        middleName: 'Devi',
        lastName: 'Sharma',
        age: 56,
        weight: 62,
        healthIssue: 'High BP & Headache',
        doctorNo: 2,
        mainListNo: 2,
        doctorQueueNo: 1,
        status: 'waiting',
        registeredBy: 'Seva Registration Desk 1',
      },
      {
        campId: camp._id,
        fName: 'Gurmukh',
        middleName: '',
        lastName: 'Singh',
        age: 34,
        weight: 74,
        healthIssue: 'Cold & Cough',
        doctorNo: 1,
        mainListNo: 3,
        doctorQueueNo: 2,
        status: 'waiting',
        registeredBy: 'Seva Registration Desk 1',
      },
    ]);

    console.log('Created sample camp and 3 demo patients.');
  }

  console.log('Seed completed successfully.');
  process.exit(0);
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
