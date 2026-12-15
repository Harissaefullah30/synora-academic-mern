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
    address: String
  },
  { timestamps: true }
);

export default mongoose.model('PmbApplicant', schema);
