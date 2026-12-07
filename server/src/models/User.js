import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    nim: {
      type: String,
      required: [true, 'NIM atau username wajib diisi'],
      unique: true,
      trim: true,
      lowercase: true
    },
    full_name: {
      type: String,
      required: [true, 'Nama lengkap wajib diisi'],
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },
    role: {
      type: String,
      required: true,
      default: 'mahasiswa'
    },
    avatar_url: {
      type: String,
      default: ''
    },
    scope_label: {
      type: String,
      trim: true,
      default: ''
    },
    is_active: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const User = mongoose.model('User', userSchema);
export default User;
