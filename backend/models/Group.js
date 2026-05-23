const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['Asset', 'Liability', 'Income', 'Expense', 'Equity'], required: true },
  isDefault: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

groupSchema.index({ companyId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Group', groupSchema);
