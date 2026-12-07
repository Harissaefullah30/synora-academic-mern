import mongoose from 'mongoose';

export const STATUS_TUGAS = ['belum', 'proses', 'selesai'];

const tugasSchema = new mongoose.Schema(
  {
    judul: {
      type: String,
      required: [true, 'Judul tugas wajib diisi'],
      trim: true,
      minlength: [3, 'Judul tugas minimal 3 karakter'],
      maxlength: [150, 'Judul tugas maksimal 150 karakter']
    },
    mataKuliah: {
      type: String,
      required: [true, 'Mata kuliah wajib diisi'],
      trim: true,
      minlength: [2, 'Mata kuliah minimal 2 karakter'],
      maxlength: [100, 'Mata kuliah maksimal 100 karakter']
    },
    deskripsi: {
      type: String,
      trim: true,
      maxlength: [1000, 'Deskripsi maksimal 1000 karakter'],
      default: ''
    },
    deadline: {
      type: Date,
      required: [true, 'Deadline tugas wajib diisi']
    },
    status: {
      type: String,
      enum: {
        values: STATUS_TUGAS,
        message: 'Status harus berupa salah satu dari: belum, proses, selesai'
      },
      default: 'belum'
    }
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    versionKey: false
  }
);

const Tugas = mongoose.model('Tugas', tugasSchema);
export default Tugas;
