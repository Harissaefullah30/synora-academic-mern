import mongoose from 'mongoose';

export const EVENT_CATEGORIES = [
  'kuliah',
  'uts',
  'uas',
  'tugas',
  'presentasi',
  'kelas',
  'kampus',
  'penting'
];

export const EVENT_LEVELS = ['kelas', 'prodi', 'fakultas', 'universitas'];

const academicEventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Judul agenda wajib diisi'],
      trim: true,
      maxlength: [200, 'Judul agenda maksimal 200 karakter']
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      default: 'kelas'
    },
    level: {
      type: String,
      enum: EVENT_LEVELS,
      default: 'kelas'
    },
    course_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null
    },
    start_at: {
      type: Date,
      required: [true, 'Waktu mulai wajib diisi']
    },
    end_at: {
      type: Date,
      default: null
    },
    all_day: {
      type: Boolean,
      default: false
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    remind_minutes: {
      type: Number,
      min: 0,
      default: null
    },
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const AcademicEvent = mongoose.model('AcademicEvent', academicEventSchema);
export default AcademicEvent;
