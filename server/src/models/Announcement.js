import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Judul pengumuman wajib diisi'], trim: true, maxlength: 200 },
    body: { type: String, required: [true, 'Isi pengumuman wajib diisi'], trim: true },
    pinned: { type: Boolean, default: false },
    course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const Announcement = mongoose.model('Announcement', announcementSchema);
export default Announcement;
