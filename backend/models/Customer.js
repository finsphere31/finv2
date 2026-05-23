const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  custNo: { type: String },
  name: { type: String, required: true, trim: true },
  mobile: { type: String, default: '' },
  address: { type: String, default: '' },
  createdBy: { type: String, default: 'admin' }, // 'admin' or agentId
  createdAt: { type: Date, default: Date.now }
});

// Compound unique index: custNo unique per company
customerSchema.index({ companyId: 1, custNo: 1 }, { unique: true, sparse: true });
customerSchema.index({ companyId: 1, name: 1 });

module.exports = mongoose.model('Customer', customerSchema);
