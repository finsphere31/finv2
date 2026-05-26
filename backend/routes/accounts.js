const express = require('express');
const router = express.Router();
const Account = require('../models/Account');
const AccountType = require('../models/AccountType');
const Customer = require('../models/Customer');
const Agent = require('../models/Agent');
const { authMiddleware, tenantGuard } = require('../middleware/auth');

// GET accounts (with optional filters)
router.get('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { custId, category, type, status } = req.query;
    let query = { companyId: req.companyId };
    if (custId) query.custId = custId;
    if (category) query.category = category;
    if (type) query.type = type;
    if (status) query.status = status;

    // Agents can access:
    // 1. Ledger accounts (cash/bank) - shared resources for all agents
    // 2. Their assigned customer accounts
    if (req.user.role === 'agent') {
      const agent = await Agent.findOne({ _id: req.user.agentId, companyId: req.companyId });
      if (agent) {
        if (category === 'ledger') {
          // Agents can access all ledger accounts (cash/bank) for deposits
          // No filter by assignedAccounts
        } else {
          // Agents can only access their assigned customer accounts
          query._id = { $in: agent.assignedAccounts };
        }
      }
    }

    const accounts = await Account.find(query).populate('custId', 'name custNo');
    res.json(accounts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single account
router.get('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const account = await Account.findOne({ _id: req.params.id, companyId: req.companyId }).populate('custId', 'name custNo');
    if (!account) return res.status(404).json({ error: 'Not found' });
    res.json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create customer account
router.post('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { custId, typeName, opDate, roi, period, periodType, maturityDate, guarantor, depositType } = req.body;

    const typeObj = await AccountType.findOne({ companyId: req.companyId, name: typeName });
    if (!typeObj) return res.status(400).json({ error: 'Account type not found' });

    const customer = await Customer.findOne({ _id: custId, companyId: req.companyId });
    if (!customer) return res.status(400).json({ error: 'Customer not found' });

    // Generate account number
    const count = await Account.countDocuments({ companyId: req.companyId, accNo: { $regex: `^${typeObj.prefix}` } });
    const accNo = typeObj.prefix + String(count + 1).padStart(4, '0');

    const account = new Account({
      companyId: req.companyId,
      custId,
      accNo,
      name: `${customer.name} - ${typeName.toUpperCase()}`,
      group: typeObj.group,
      type: typeName,
      category: 'customer',
      balance: 0,
      status: 'active',
      opDate: opDate || new Date().toISOString().split('T')[0],
      roi: roi || null,
      period: period || null,
      periodType: periodType || 'months',
      maturityDate: maturityDate || null,
      guarantor: guarantor || '',
      depositType: depositType || ''
    });
    await account.save();

    // Auto-assign to agent if agent is creating
    if (req.user.role === 'agent') {
      await Agent.findByIdAndUpdate(req.user.agentId, { $addToSet: { assignedAccounts: account._id } });
    }

    res.status(201).json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create ledger account
router.post('/ledger', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { name, group, type } = req.body;

    const exists = await Account.findOne({ companyId: req.companyId, name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (exists) return res.status(400).json({ error: 'Account name already exists' });

    const account = new Account({
      companyId: req.companyId,
      name,
      group,
      type: type || 'general',
      category: 'ledger',
      balance: 0,
      status: 'active',
      opDate: new Date().toISOString().split('T')[0]
    });
    await account.save();
    res.status(201).json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update account
router.put('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { name, opDate, roi, period, periodType, maturityDate, guarantor, custId, group, type } = req.body;
    const update = { name, opDate, roi, period, periodType, maturityDate, guarantor, group, type };
    if (custId) {
      const cust = await Customer.findOne({ _id: custId, companyId: req.companyId });
      if (cust) update.custId = custId;
    }

    const account = await Account.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      update,
      { new: true }
    );
    if (!account) return res.status(404).json({ error: 'Not found' });
    res.json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH toggle status
router.patch('/:id/status', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { status } = req.body;
    const account = await Account.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!account) return res.status(404).json({ error: 'Not found' });

    if (status === 'inactive' && Math.abs(account.balance) > 0.01) {
      return res.status(400).json({ error: 'Cannot deactivate account with non-zero balance' });
    }
    account.status = status;
    await account.save();
    res.json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update account
router.put('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { type, opDate, roi, period, periodType, maturityDate, guarantor, depositType, status } = req.body;
    
    const account = await Account.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!account) return res.status(404).json({ error: 'Not found' });

    // Update editable fields
    if (type !== undefined) account.type = type;
    if (opDate !== undefined) account.opDate = opDate;
    if (roi !== undefined) account.roi = roi;
    if (period !== undefined) account.period = period;
    if (periodType !== undefined) account.periodType = periodType;
    if (maturityDate !== undefined) account.maturityDate = maturityDate;
    if (guarantor !== undefined) account.guarantor = guarantor;
    if (depositType !== undefined) account.depositType = depositType;
    if (status !== undefined) account.status = status;

    await account.save();
    res.json(account);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE account
router.delete('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const Transaction = require('../models/Transaction');
    const hasTrans = await Transaction.exists({ companyId: req.companyId, $or: [{ accId: req.params.id }, { secAccId: req.params.id }] });
    if (hasTrans) return res.status(400).json({ error: 'Cannot delete: transactions exist' });

    const account = await Account.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!account) return res.status(404).json({ error: 'Not found' });
    if (Math.abs(account.balance) > 0.01) return res.status(400).json({ error: 'Cannot delete account with balance' });

    await account.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
