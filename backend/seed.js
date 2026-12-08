require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const connectDB = require('./config/db');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const SEED_DOCTORS = [
  {
    name: 'Dr. Aarav Mehta',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    specialization: 'Dermatology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Kulkarni',
    specialization: 'Orthopedics',
    consultationFee: 700,
    isAvailable: true,
  },
  {
    name: 'Dr. Sneha Joshi',
    specialization: 'Pediatrics',
    consultationFee: 600,
    isAvailable: false,
  },
];

async function seed() {
  try {
    await connectDB();

    await Doctor.deleteMany({});
    const insertedDoctors = await Doctor.insertMany(SEED_DOCTORS);
    console.log(`Seeded ${insertedDoctors.length} doctors (including 1 unavailable).`);

    // Create a doctor account directly in MongoDB (role: 'doctor')
    const doctorEmail = 'doctor@medislot.com';
    const existingDoctorUser = await User.findOne({ email: doctorEmail });
    if (!existingDoctorUser) {
      const hashedPassword = await bcrypt.hash('Doctor@123', 10);
      await User.create({
        name: 'Dr. Aarav Mehta',
        email: doctorEmail,
        password: hashedPassword,
        phone: '9876543210',
        role: 'doctor',
      });
      console.log(`Created doctor login account: ${doctorEmail} / Doctor@123`);
    } else {
      console.log(`Doctor login account already exists: ${doctorEmail}`);
    }

    // Create a sample patient account for quick testing
    const patientEmail = 'patient@medislot.com';
    const existingPatientUser = await User.findOne({ email: patientEmail });
    if (!existingPatientUser) {
      const hashedPassword = await bcrypt.hash('Patient@123', 10);
      await User.create({
        name: 'Het Patel',
        email: patientEmail,
        password: hashedPassword,
        phone: '9876543211',
        role: 'patient',
      });
      console.log(`Created patient login account: ${patientEmail} / Patient@123`);
    } else {
      console.log(`Patient login account already exists: ${patientEmail}`);
    }

    await mongoose.connection.close();
    console.log('Database seeding complete.');
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }
}

seed();
