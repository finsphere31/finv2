const mongoose = require('mongoose');

const accountTypeSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  name: { type: String, required: true, trim: true },
  prefix: { type: String, required: true, uppercase: true },
  group: { type: String, required: true },
  isDefault: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

accountTypeSchema.index({ companyId: 1, name: 1 }, { unique: true });
accountTypeSchema.index({ companyId: 1, prefix: 1 }, { unique: true });

module.exports = mongoose.model('AccountType', accountTypeSchema);
