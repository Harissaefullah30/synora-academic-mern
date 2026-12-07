import mongoose from 'mongoose';

const scheduleSchema = new mongoose.Schema(
  {
    day_of_week: { type: Number, required: true, min: 1, max: 7 },
    start_time: { type: String, required: true, trim: true },
    end_time: { type: String, required: true, trim: true },
    room: { type: String, trim: true, default: '' }
  },
  { _id: true }
);

const courseSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Kode mata kuliah wajib diisi'],
      trim: true,
      maxlength: [20, 'Kode maksimal 20 karakter']
    },
    name: {
      type: String,
      required: [true, 'Nama mata kuliah wajib diisi'],
      trim: true,
      maxlength: [120, 'Nama mata kuliah maksimal 120 karakter']
    },
    sks: {
      type: Number,
      required: [true, 'Jumlah SKS wajib diisi'],
      min: [1, 'Minimal 1 SKS'],
      max: [6, 'Maksimal 6 SKS'],
      default: 2
    },
    semester: { type: String, trim: true, maxlength: 20, default: '' },
    lecturer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lecturer', default: null },
    room: { type: String, trim: true, maxlength: 60, default: '' },
    description: { type: String, trim: true, default: '' },
    assignment_info: { type: String, trim: true, default: '' },
    schedules: { type: [scheduleSchema], default: [] }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const Course = mongoose.model('Course', courseSchema);
export default Course;
