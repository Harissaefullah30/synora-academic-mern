import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    full_name: { type: String, required: true },
    otpHash: String,
    otpExpires: Date,
    otpSentAt: Date,
    attempts: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
    reg_number: String,
    phone: String,
    birth_date: String,
    school: String,
    program: String,
    address: String,
    gender: String,
    birth_place: String,
    school_major: String,
    grad_year: String,
    passwordHash: String,
    status: { type: String, default: 'pendaftar' },
    note: String,
    docs: { type: Map, of: String, default: {} },
    testDeadline: Date,
    score: Number,
    answers: [Number],
    loginFails: { type: Number, default: 0 },
    lockUntil: Date,
    consentAt: Date,
    verified: [String],
    docNotes: { type: Map, of: String, default: {} },
    history: [{ _id: false, status: String, note: String, at: { type: Date, default: Date.now } }],
    nim: String,
    period: String
  },
  { timestamps: true }
);

export default mongoose.model('PmbApplicant', schema);
