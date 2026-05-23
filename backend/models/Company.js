const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name:              { type: String, required: true, trim: true },
  slug:              { type: String, unique: true, lowercase: true },
  adminUsername:     { type: String, required: true },
  adminPasswordHash: { type: String, required: true },
  logo:              { type: String, default: null },
  address:           { type: String, default: '' },
  city:              { type: String, default: '' },
  state:             { type: String, default: '' },
  pincode:           { type: String, default: '' },
  mobile:            { type: String, default: '' },
  email:             { type: String, default: '' },
  website:           { type: String, default: '' },
  adminName:         { type: String, default: '' },
  businessType:      { type: String, default: 'Finance' },
  recoveryMobile:    { type: String, default: '' },
  recoveryEmail:     { type: String, default: '' },
  plan:              { type: String, enum: ['trial','basic','standard','premium'], default: 'trial' },
  subscriptionStart: { type: Date, default: Date.now },
  subscriptionEnd:   { type: Date, default: () => new Date(Date.now() + 30*24*60*60*1000) },
  maxAgents:         { type: Number, default: 5 },
  maxCustomers:      { type: Number, default: 500 },
  notes:             { type: String, default: '' },
  isActive:          { type: Boolean, default: true },
  suspendReason:     { type: String, default: '' },
  createdAt:         { type: Date, default: Date.now },
  updatedAt:         { type: Date, default: Date.now }
});

companySchema.pre('save', function(next) {
  this.updatedAt = new Date();
  if (!this.slug) {
    this.slug = this.name.toLowerCase().replace(/[^a-z0-9]/g,'_') + '_' + Date.now();
  }
  next();
});

companySchema.virtual('isExpired').get(function() {
  return this.subscriptionEnd && new Date() > new Date(this.subscriptionEnd);
});

companySchema.virtual('daysRemaining').get(function() {
  if (!this.subscriptionEnd) return 0;
  const diff = new Date(this.subscriptionEnd) - new Date();
  return Math.max(0, Math.ceil(diff / (1000*60*60*24)));
});

companySchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Company', companySchema);
