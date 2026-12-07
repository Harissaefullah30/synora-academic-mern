import mongoose from 'mongoose';

const lecturerSchema = new mongoose.Schema(
  {
    full_name: { type: String, required: [true, 'Nama dosen wajib diisi'], trim: true },
    nip: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    expertise: { type: String, trim: true, default: '' }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const Lecturer = mongoose.model('Lecturer', lecturerSchema);
export default Lecturer;
