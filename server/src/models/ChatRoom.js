import mongoose from 'mongoose';

const chatRoomSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Nama ruang wajib diisi'], trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    kind: { type: String, enum: ['pengurus', 'dosen_pengurus'], default: 'pengurus' },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const ChatRoom = mongoose.model('ChatRoom', chatRoomSchema);
export default ChatRoom;
