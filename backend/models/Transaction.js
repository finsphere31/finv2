const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  date: { type: String, required: true },
  accId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
  secAccId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
  type: {
    type: String,
    enum: ['deposit', 'withdraw', 'disburse', 'repay_princ', 'income', 'expense', 'agent_handover', 'adjustment'],
    required: true
  },
  amt: { type: Number, required: true, min: 0.01 },
  desc: { type: String, default: '' },
  by: { type: String, enum: ['admin', 'agent'], default: 'admin' },
  agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent', default: null },
  comm: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

transactionSchema.index({ companyId: 1, date: -1 });
transactionSchema.index({ companyId: 1, accId: 1 });
transactionSchema.index({ companyId: 1, agentId: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
