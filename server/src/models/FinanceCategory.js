import mongoose from 'mongoose';

const financeCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Nama kategori wajib diisi'],
      trim: true,
      maxlength: 60
    },
    type: {
      type: String,
      enum: ['pemasukan', 'pengeluaran'],
      required: true
    }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const FinanceCategory = mongoose.model('FinanceCategory', financeCategorySchema);
export default FinanceCategory;
