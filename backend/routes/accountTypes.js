const express = require('express');
const router = express.Router();
const AccountType = require('../models/AccountType');
const { authMiddleware, tenantGuard, companyAdminOnly } = require('../middleware/auth');

router.get('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const types = await AccountType.find({ companyId: req.companyId }).sort({ name: 1 });
    res.json(types);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { name, prefix, group } = req.body;
    const exists = await AccountType.findOne({ companyId: req.companyId, $or: [{ name: { $regex: new RegExp(`^${name}$`, 'i') } }, { prefix: prefix.toUpperCase() }] });
    if (exists) return res.status(400).json({ error: 'Name or prefix already exists' });
    const at = new AccountType({ companyId: req.companyId, name, prefix: prefix.toUpperCase(), group });
    await at.save();
    res.status(201).json(at);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { name, prefix, group } = req.body;
    const at = await AccountType.findOneAndUpdate({ _id: req.params.id, companyId: req.companyId }, { name, prefix: prefix.toUpperCase(), group }, { new: true });
    if (!at) return res.status(404).json({ error: 'Not found' });
    res.json(at);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const Account = require('../models/Account');
    const at = await AccountType.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!at) return res.status(404).json({ error: 'Not found' });
    const hasAccounts = await Account.exists({ companyId: req.companyId, type: at.name });
    if (hasAccounts) return res.status(400).json({ error: 'Cannot delete: accounts exist with this type' });
    await at.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
