import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'main' },
  periods: [{ _id: false, pid: String, name: String, program: String, start: String, end: String, quota: Number }],
  duration: { type: Number, default: 60 },
  passScore: { type: Number, default: 75 },
  questions: [{ _id: false, q: String, options: [String], answer: Number }]
});

export default mongoose.model('PmbConfig', schema);
