import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Judul materi wajib diisi'], trim: true, maxlength: 200 },
    kind: { type: String, enum: ['file', 'link'], required: true, default: 'link' },
    course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    link_url: { type: String, trim: true, default: '' },
    file_name: { type: String, trim: true, default: '' },
    mime_type: { type: String, trim: true, default: '' },
    file_size: { type: Number, default: 0 },
    file_data: { type: String, default: '' },
    visible_to_lecturers: { type: Boolean, default: true },
    uploaded_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const Document = mongoose.model('Document', documentSchema);
export default Document;
