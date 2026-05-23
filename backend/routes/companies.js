const express  = require('express');
const router   = express.Router();
const bcrypt   = require('bcryptjs');
const Company  = require('../models/Company');
const Group    = require('../models/Group');
const AccType  = require('../models/AccountType');
const Account  = require('../models/Account');
const { authMiddleware, superAdminOnly } = require('../middleware/auth');

const PLAN_LIMITS = {
  trial:    { maxAgents: 2,   maxCustomers: 100,  label: 'Trial (30 days)' },
  basic:    { maxAgents: 5,   maxCustomers: 500,  label: 'Basic' },
  standard: { maxAgents: 15,  maxCustomers: 2000, label: 'Standard' },
  premium:  { maxAgents: 100, maxCustomers: 99999,label: 'Premium' },
};

const PLAN_DURATIONS = { trial: 30, basic: 365, standard: 365, premium: 365 };

const DEFAULT_GROUPS = [
  { name:'Cash', type:'Asset' }, { name:'Bank', type:'Asset' },
  { name:'Loans', type:'Asset' }, { name:'Deposits', type:'Liability' },
  { name:'Income', type:'Income' }, { name:'Expense', type:'Expense' },
  { name:'Equity', type:'Equity' }
];
const DEFAULT_TYPES = [
  { name:'Pigmy', prefix:'PG', group:'Deposits' }, { name:'Loan', prefix:'LN', group:'Loans' },
  { name:'Savings', prefix:'SB', group:'Deposits' }, { name:'RD', prefix:'RD', group:'Deposits' },
  { name:'Gold Loan', prefix:'GL', group:'Loans' }, { name:'Personal Loan', prefix:'PL', group:'Loans' },
  { name:'Property Loan', prefix:'PR', group:'Loans' }
];

// GET all companies (with stats)
router.get('/', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const companies = await Company.find().sort({ createdAt: -1 });
    res.json(companies);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET single company
router.get('/:id', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: 'Not found' });
    res.json(company);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET company stats
router.get('/:id/stats', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const Customer    = require('../models/Customer');
    const Transaction = require('../models/Transaction');
    const Agent       = require('../models/Agent');
    const [custCount, txCount, agentCount] = await Promise.all([
      Customer.countDocuments({ companyId: req.params.id }),
      Transaction.countDocuments({ companyId: req.params.id }),
      Agent.countDocuments({ companyId: req.params.id, isActive: true }),
    ]);
    res.json({ customers: custCount, transactions: txCount, agents: agentCount });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create company
router.post('/', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const { name, adminUsername, adminPassword, email, mobile, address, city,
            state, pincode, website, adminName, businessType, plan, notes,
            subscriptionDays } = req.body;

    if (!name || !adminUsername || !adminPassword)
      return res.status(400).json({ error: 'Name, username and password are required' });

    const selectedPlan  = plan || 'trial';
    const limits        = PLAN_LIMITS[selectedPlan] || PLAN_LIMITS.trial;
    const days          = subscriptionDays ? parseInt(subscriptionDays) : PLAN_DURATIONS[selectedPlan];
    const hash          = await bcrypt.hash(adminPassword, 10);

    const company = new Company({
      name, adminUsername, adminPasswordHash: hash,
      email, mobile, address, city, state, pincode, website, adminName,
      businessType: businessType || 'Finance',
      plan: selectedPlan,
      subscriptionStart: new Date(),
      subscriptionEnd: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      maxAgents: limits.maxAgents,
      maxCustomers: limits.maxCustomers,
      notes: notes || '',
    });
    await company.save();

    // Seed defaults
    await Group.insertMany(DEFAULT_GROUPS.map(g => ({ ...g, companyId: company._id, isDefault: true })));
    await AccType.insertMany(DEFAULT_TYPES.map(t => ({ ...t, companyId: company._id, isDefault: true })));
    const today = new Date().toISOString().split('T')[0];
    await Account.insertMany([
      { companyId: company._id, name:'Cash',            group:'Cash',    type:'cash',    category:'ledger', balance:0, status:'active', opDate:today, isDefault:true },
      { companyId: company._id, name:'Bank',            group:'Bank',    type:'bank',    category:'ledger', balance:0, status:'active', opDate:today, isDefault:true },
      { companyId: company._id, name:'Interest Income', group:'Income',  type:'general', category:'ledger', balance:0, status:'active', opDate:today, isDefault:true },
      { companyId: company._id, name:'Rent Expense',    group:'Expense', type:'general', category:'ledger', balance:0, status:'active', opDate:today, isDefault:true },
      { companyId: company._id, name:'Other Charges',   group:'Expense', type:'general', category:'ledger', balance:0, status:'active', opDate:today, isDefault:true },
    ]);

    res.status(201).json({ message: 'Company created successfully', company });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ error: 'Company name already exists' });
    res.status(500).json({ error: err.message });
  }
});

// PUT update company
router.put('/:id', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const { name, adminUsername, adminPassword, email, mobile, address, city,
            state, pincode, website, adminName, businessType, isActive,
            suspendReason, notes } = req.body;

    const update = { name, adminUsername, email, mobile, address, city, state,
                     pincode, website, adminName, businessType, isActive, suspendReason, notes };
    if (adminPassword) update.adminPasswordHash = await bcrypt.hash(adminPassword, 10);

    const company = await Company.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!company) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Updated successfully', company });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT renew / change subscription
router.put('/:id/subscription', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const { plan, days } = req.body;
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: 'Not found' });

    const selectedPlan = plan || company.plan;
    const limits       = PLAN_LIMITS[selectedPlan] || PLAN_LIMITS.basic;
    const addDays      = parseInt(days) || PLAN_DURATIONS[selectedPlan];

    // If already expired, start fresh from today; else extend from current end
    const base = company.isExpired ? new Date() : new Date(company.subscriptionEnd);
    const newEnd = new Date(base.getTime() + addDays * 24 * 60 * 60 * 1000);

    company.plan             = selectedPlan;
    company.subscriptionEnd  = newEnd;
    company.subscriptionStart = company.isExpired ? new Date() : company.subscriptionStart;
    company.maxAgents        = limits.maxAgents;
    company.maxCustomers     = limits.maxCustomers;
    company.isActive         = true;
    company.suspendReason    = '';
    await company.save();

    res.json({ message: `Subscription renewed until ${newEnd.toLocaleDateString()}`, company });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE (soft deactivate)
router.delete('/:id', authMiddleware, superAdminOnly, async (req, res) => {
  try {
    const { reason } = req.body;
    const company = await Company.findByIdAndUpdate(
      req.params.id,
      { isActive: false, suspendReason: reason || 'Suspended by admin' },
      { new: true }
    );
    if (!company) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Company suspended' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
