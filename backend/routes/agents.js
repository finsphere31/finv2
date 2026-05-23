const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Agent = require('../models/Agent');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const { authMiddleware, tenantGuard, companyAdminOnly } = require('../middleware/auth');

// GET all agents
router.get('/', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const agents = await Agent.find({ companyId: req.companyId, isActive: true })
      .select('-passwordHash');
    res.json(agents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create agent
router.post('/', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { username, password, mobile, address, commission } = req.body;

    const exists = await Agent.findOne({ companyId: req.companyId, username: { $regex: new RegExp(`^${username}$`, 'i') } });
    if (exists) return res.status(400).json({ error: 'Username already exists' });

    const hash = await bcrypt.hash(password, 10);
    const agent = new Agent({
      companyId: req.companyId,
      username,
      passwordHash: hash,
      mobile: mobile || '',
      address: address || '',
      commission: parseFloat(commission) || 0
    });
    await agent.save();
    res.status(201).json({ ...agent.toObject(), passwordHash: undefined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update agent
router.put('/:id', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { username, password, mobile, address, commission } = req.body;
    const update = { username, mobile, address, commission: parseFloat(commission) || 0 };
    if (password) update.passwordHash = await bcrypt.hash(password, 10);

    const agent = await Agent.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      update, { new: true }
    ).select('-passwordHash');
    if (!agent) return res.status(404).json({ error: 'Not found' });
    res.json(agent);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE agent
router.delete('/:id', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    await Agent.findOneAndUpdate({ _id: req.params.id, companyId: req.companyId }, { isActive: false });
    res.json({ message: 'Agent deactivated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT assign accounts to agent
router.put('/:id/assign', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { accountIds } = req.body;
    const agent = await Agent.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      { $addToSet: { assignedAccounts: { $each: accountIds } } },
      { new: true }
    ).select('-passwordHash');
    if (!agent) return res.status(404).json({ error: 'Not found' });
    res.json(agent);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET agent cash holding
router.get('/:id/cash', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const transactions = await Transaction.find({ companyId: req.companyId, agentId: req.params.id });
    let balance = 0;
    transactions.forEach(t => {
      if (['deposit', 'repay_princ'].includes(t.type)) balance += t.amt;
      else if (['withdraw', 'disburse', 'agent_handover'].includes(t.type)) balance -= t.amt;
    });
    res.json({ balance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST agent handover
router.post('/handover', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { agentId, amt, date } = req.body;
    const agent = await Agent.findOne({ _id: agentId, companyId: req.companyId });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const cashAcc = await Account.findOne({ companyId: req.companyId, type: 'cash' });
    if (!cashAcc) return res.status(400).json({ error: 'Cash account not found' });

    const commission = (parseFloat(amt) * (agent.commission || 0)) / 100;
    cashAcc.balance += parseFloat(amt);
    await cashAcc.save();

    const transaction = new Transaction({
      companyId: req.companyId,
      date: date || new Date().toISOString().split('T')[0],
      accId: cashAcc._id,
      secAccId: cashAcc._id,
      type: 'agent_handover',
      amt: parseFloat(amt),
      desc: `Agent Handover (Commission: ${commission.toFixed(2)})`,
      by: 'admin',
      agentId,
      comm: commission
    });
    await transaction.save();
    res.status(201).json({ transaction, commission });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
