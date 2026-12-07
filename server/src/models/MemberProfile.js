import mongoose from 'mongoose';

const extraItemSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 40 },
    value: { type: String, trim: true, maxlength: 160 }
  },
  { _id: false }
);

const memberProfileSchema = new mongoose.Schema(
  {
    nim: { type: String, required: [true, 'NIM wajib diisi'], unique: true, trim: true },
    full_name: { type: String, required: [true, 'Nama lengkap wajib diisi'], trim: true, maxlength: 120 },
    program_studi: { type: String, trim: true, default: 'S1 Teknik Informatika' },
    origin: { type: String, trim: true, maxlength: 80, default: '' },
    hobby: { type: String, trim: true, maxlength: 120, default: '' },
    interests: { type: String, trim: true, maxlength: 160, default: '' },
    favorite_song: { type: String, trim: true, maxlength: 120, default: '' },
    bio: { type: String, trim: true, maxlength: 600, default: '' },
    photo_url: { type: String, default: '' },
    extra: { type: [extraItemSchema], default: [] },
    is_active: { type: Boolean, default: true }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const MemberProfile = mongoose.model('MemberProfile', memberProfileSchema);
export default MemberProfile;
