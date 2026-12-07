import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['pemasukan', 'pengeluaran'],
      required: true
    },
    amount: {
      type: Number,
      required: [true, 'Jumlah nominal wajib diisi'],
      min: [1, 'Jumlah nominal minimal Rp 1']
    },
    trx_date: {
      type: String,
      required: [true, 'Tanggal transaksi wajib diisi'],
      trim: true
    },
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FinanceCategory',
      required: [true, 'Kategori wajib dipilih']
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false }
);

const Transaction = mongoose.model('Transaction', transactionSchema);
export default Transaction;
