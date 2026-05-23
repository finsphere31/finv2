const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Customer = require('../models/Customer');
const Group = require('../models/Group');
const Agent = require('../models/Agent');
const { authMiddleware, tenantGuard } = require('../middleware/auth');

// GET balance for an account (calculated from transactions)
async function getAccountBalance(companyId, accountId, toDate, fromDate) {
  const query = { companyId, $or: [{ accId: accountId }, { secAccId: accountId }] };
  if (toDate || fromDate) {
    query.date = {};
    if (fromDate) query.date.$gte = fromDate;
    if (toDate) query.date.$lte = toDate;
  }

  const transactions = await Transaction.find(query);
  const account = await Account.findById(accountId);
  if (!account) return 0;
  const group = await Group.findOne({ companyId, name: account.group });
  const isAssetOrExpense = group && (group.type === 'Asset' || group.type === 'Expense');

  let balance = 0;
  transactions.forEach(t => {
    if (t.type === 'adjustment') {
      if (t.accId.toString() === accountId.toString()) {
        balance += isAssetOrExpense ? t.amt : -t.amt;
      } else if (t.secAccId && t.secAccId.toString() === accountId.toString()) {
        balance += isAssetOrExpense ? -t.amt : t.amt;
      }
    } else {
      if (t.accId.toString() === accountId.toString()) {
        const isAsset = isAssetOrExpense;
        if (['disburse', 'withdraw', 'expense'].includes(t.type)) balance += isAsset ? t.amt : -t.amt;
        if (['deposit', 'repay_princ', 'income'].includes(t.type)) balance += isAsset ? -t.amt : t.amt;
      } else if (t.secAccId && t.secAccId.toString() === accountId.toString()) {
        if (t.by === 'agent' && t.type !== 'agent_handover') return;
        if (['deposit', 'repay_princ', 'income', 'agent_handover'].includes(t.type)) balance += t.amt;
        else balance -= t.amt;
      }
    }
  });
  return balance;
}

// GET dashboard stats
router.get('/dashboard', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const companyId = req.companyId;
    const transactions = await Transaction.find({ companyId });
    const groups = await Group.find({ companyId });
    const incomeGroups = groups.filter(g => g.type === 'Income').map(g => g.name);
    const expenseGroups = groups.filter(g => g.type === 'Expense').map(g => g.name);
    const accounts = await Account.find({ companyId });

    let totalIncome = 0, totalExpense = 0, totalReceipts = 0, totalCount = transactions.length;

    transactions.forEach(t => {
      const acc = accounts.find(a => a._id.toString() === t.accId.toString());
      if (!acc) return;
      if (incomeGroups.includes(acc.group)) totalIncome += t.amt;
      if (expenseGroups.includes(acc.group)) totalExpense += t.amt;
      if (['deposit', 'repay_princ'].includes(t.type)) totalReceipts += t.amt;
    });

    let cashBalance = 0;
    if (req.user.role === 'agent') {
      const agentTrans = transactions.filter(t => t.agentId && t.agentId.toString() === req.user.agentId);
      agentTrans.forEach(t => {
        if (['deposit', 'repay_princ'].includes(t.type)) cashBalance += t.amt;
        else if (['withdraw', 'disburse', 'agent_handover'].includes(t.type)) cashBalance -= t.amt;
      });
    } else {
      const cashAcc = accounts.find(a => a.type === 'cash');
      cashBalance = cashAcc ? cashAcc.balance : 0;
    }

    res.json({ cashBalance, totalReceipts, totalIncome, totalExpense, totalCount });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
