import mongoose from 'mongoose';

export const ATTENDANCE_STATUS = ['hadir', 'izin', 'sakit', 'alfa'];

const detailSchema = new mongoose.Schema(
  {
    student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ATTENDANCE_STATUS, default: 'hadir' },
    note: { type: String, trim: true, maxlength: 200, default: '' }
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    lecturer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lecturer', default: null },
    meeting_date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    topic: { type: String, trim: true, maxlength: 200, default: '' },
    details: { type: [detailSchema], default: [] },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

attendanceSchema.index({ course_id: 1, meeting_date: 1 }, { unique: true });

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance;
