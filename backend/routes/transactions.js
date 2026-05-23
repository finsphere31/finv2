const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Agent = require('../models/Agent');
const { authMiddleware, tenantGuard } = require('../middleware/auth');

function getTxMod(account, type) {
  const assetTypes = ['Asset', 'Expense'];
  // We determine based on group type but pass group type directly
  const isAsset = account.groupType === 'Asset';
  const isLiability = account.groupType === 'Liability';
  const t = type.toLowerCase();
  if (isAsset) {
    if (['disburse', 'withdraw', 'expense'].includes(t)) return 1;
    if (['deposit', 'repay_princ', 'income'].includes(t)) return -1;
  }
  if (isLiability) {
    if (['deposit', 'repay_princ'].includes(t)) return 1;
    if (['withdraw', 'disburse'].includes(t)) return -1;
  }
  return 1;
}

// GET transactions with filters
router.get('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { from, to, accId, search, limit = 50 } = req.query;
    let query = { companyId: req.companyId };

    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = from;
      if (to) query.date.$lte = to;
    }
    if (accId) query.$or = [{ accId }, { secAccId: accId }];

    // Agent isolation
    if (req.user.role === 'agent') {
      const agent = await Agent.findOne({ _id: req.user.agentId, companyId: req.companyId });
      if (agent) {
        query.accId = { $in: agent.assignedAccounts };
        delete query.$or;
      }
    }

    const transactions = await Transaction.find(query)
      .populate('accId', 'name accNo type group custId')
      .populate('secAccId', 'name type')
      .populate('agentId', 'username')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json(transactions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create transaction
router.post('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { date, accId, secAccId, type, amt, desc } = req.body;

    const primaryAcc = await Account.findOne({ _id: accId, companyId: req.companyId });
    const secondaryAcc = await Account.findOne({ _id: secAccId, companyId: req.companyId });

    if (!primaryAcc || !secondaryAcc) return res.status(400).json({ error: 'Account not found' });

    const Group = require('../models/Group');
    const group = await Group.findOne({ companyId: req.companyId, name: primaryAcc.group });
    primaryAcc.groupType = group ? group.type : 'Asset';

    const mod = getTxMod(primaryAcc, type);
    primaryAcc.balance += (parseFloat(amt) * mod);

    // Update secondary (cash/bank) — admin only for cash movement
    if (req.user.role === 'admin') {
      const isReceipt = ['deposit', 'repay_princ', 'income', 'agent_handover'].includes(type);
      secondaryAcc.balance += isReceipt ? parseFloat(amt) : -parseFloat(amt);
    }

    await primaryAcc.save();
    await secondaryAcc.save();

    const transaction = new Transaction({
      companyId: req.companyId,
      date,
      accId,
      secAccId,
      type,
      amt: parseFloat(amt),
      desc: desc || '',
      by: req.user.role,
      agentId: req.user.role === 'agent' ? req.user.agentId : null
    });
    await transaction.save();

    res.status(201).json(transaction);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST adjustment entry (double entry)
router.post('/adjustment', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { date, drId, crId, amt, desc } = req.body;
    if (drId === crId) return res.status(400).json({ error: 'DR and CR accounts must differ' });

    const Group = require('../models/Group');
    const drAcc = await Account.findOne({ _id: drId, companyId: req.companyId });
    const crAcc = await Account.findOne({ _id: crId, companyId: req.companyId });
    if (!drAcc || !crAcc) return res.status(400).json({ error: 'Account not found' });

    const drGroup = await Group.findOne({ companyId: req.companyId, name: drAcc.group });
    const crGroup = await Group.findOne({ companyId: req.companyId, name: crAcc.group });

    const isDrAsset = drGroup && (drGroup.type === 'Asset' || drGroup.type === 'Expense');
    const isCrAsset = crGroup && (crGroup.type === 'Asset' || crGroup.type === 'Expense');

    drAcc.balance += isDrAsset ? parseFloat(amt) : -parseFloat(amt);
    crAcc.balance += isCrAsset ? -parseFloat(amt) : parseFloat(amt);

    await drAcc.save();
    await crAcc.save();

    const transaction = new Transaction({
      companyId: req.companyId,
      date,
      accId: drId,
      secAccId: crId,
      type: 'adjustment',
      amt: parseFloat(amt),
      desc: `[ADJ] ${desc || ''}`,
      by: req.user.role
    });
    await transaction.save();
    res.status(201).json(transaction);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update transaction
router.put('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { date, type, amt, desc } = req.body;
    const t = await Transaction.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!t) return res.status(404).json({ error: 'Not found' });

    const Group = require('../models/Group');
    const primAcc = await Account.findById(t.accId);
    const secAcc = t.secAccId ? await Account.findById(t.secAccId) : null;

    // Reverse old
    if (primAcc) {
      const g = await Group.findOne({ companyId: req.companyId, name: primAcc.group });
      primAcc.groupType = g ? g.type : 'Asset';
      primAcc.balance -= (t.amt * getTxMod(primAcc, t.type));
      await primAcc.save();
    }
    if (secAcc) {
      const isOldReceipt = ['deposit', 'repay_princ', 'income', 'agent_handover'].includes(t.type);
      secAcc.balance += isOldReceipt ? -t.amt : t.amt;
      await secAcc.save();
    }

    // Apply new
    t.date = date; t.type = type; t.amt = parseFloat(amt); t.desc = desc;
    if (primAcc) {
      const g = await Group.findOne({ companyId: req.companyId, name: primAcc.group });
      primAcc.groupType = g ? g.type : 'Asset';
      primAcc.balance += (t.amt * getTxMod(primAcc, t.type));
      await primAcc.save();
    }
    if (secAcc) {
      const isNewReceipt = ['deposit', 'repay_princ', 'income', 'agent_handover'].includes(t.type);
      secAcc.balance += isNewReceipt ? t.amt : -t.amt;
      await secAcc.save();
    }

    await t.save();
    res.json(t);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE transaction
router.delete('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const t = await Transaction.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!t) return res.status(404).json({ error: 'Not found' });

    const Group = require('../models/Group');
    const primAcc = await Account.findById(t.accId);
    const secAcc = t.secAccId ? await Account.findById(t.secAccId) : null;

    if (primAcc) {
      const g = await Group.findOne({ companyId: req.companyId, name: primAcc.group });
      primAcc.groupType = g ? g.type : 'Asset';
      primAcc.balance -= (t.amt * getTxMod(primAcc, t.type));
      await primAcc.save();
    }
    if (secAcc) {
      const isReceipt = ['deposit', 'repay_princ', 'income', 'agent_handover'].includes(t.type);
      secAcc.balance += isReceipt ? -t.amt : t.amt;
      await secAcc.save();
    }

    await t.deleteOne();
    res.json({ message: 'Deleted and balances reversed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
