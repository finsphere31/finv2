const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  custId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
  accNo: { type: String, default: '' },
  name: { type: String, required: true },
  group: { type: String, required: true },
  type: { type: String, required: true }, // cash, bank, general, or account type name
  category: { type: String, enum: ['ledger', 'customer'], default: 'ledger' },
  balance: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'inactive', 'closed'], default: 'active' },
  opDate: { type: String },
  // Loan-specific fields
  roi: { type: Number, default: null },
  period: { type: Number, default: null },
  periodType: { type: String, default: 'months' },
  maturityDate: { type: String, default: null },
  guarantor: { type: String, default: '' },
  isDefault: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

accountSchema.index({ companyId: 1, accNo: 1 });
accountSchema.index({ companyId: 1, custId: 1 });
accountSchema.index({ companyId: 1, category: 1 });

module.exports = mongoose.model('Account', accountSchema);
