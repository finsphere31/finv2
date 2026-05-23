const mongoose = require('mongoose');

const agentSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  username: { type: String, required: true },
  passwordHash: { type: String, required: true },
  mobile: { type: String, default: '' },
  address: { type: String, default: '' },
  commission: { type: Number, default: 0 }, // commission %
  assignedAccounts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Account' }],
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

agentSchema.index({ companyId: 1, username: 1 }, { unique: true });

module.exports = mongoose.model('Agent', agentSchema);
