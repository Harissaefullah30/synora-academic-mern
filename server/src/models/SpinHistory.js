import mongoose from 'mongoose';

const groupMemberSchema = new mongoose.Schema(
  {
    id: { type: String },
    nim: { type: String },
    full_name: { type: String }
  },
  { _id: false }
);

const spinGroupSchema = new mongoose.Schema(
  {
    group_no: { type: Number, required: true },
    name: { type: String, required: true },
    members: { type: [groupMemberSchema], default: [] }
  },
  { _id: false }
);

const spinHistorySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    total_students: { type: Number, required: true },
    num_groups: { type: Number, required: true },
    groups: { type: [spinGroupSchema], default: [] },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const SpinHistory = mongoose.model('SpinHistory', spinHistorySchema);
export default SpinHistory;
