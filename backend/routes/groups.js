const express = require('express');
const router = express.Router();
const Group = require('../models/Group');
const { authMiddleware, tenantGuard, companyAdminOnly } = require('../middleware/auth');

router.get('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const groups = await Group.find({ companyId: req.companyId }).sort({ type: 1, name: 1 });
    res.json(groups);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { name, type } = req.body;
    const exists = await Group.findOne({ companyId: req.companyId, name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (exists) return res.status(400).json({ error: 'Group name already exists' });
    const group = new Group({ companyId: req.companyId, name, type });
    await group.save();
    res.status(201).json(group);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const group = await Group.findOneAndUpdate({ _id: req.params.id, companyId: req.companyId }, req.body, { new: true });
    if (!group) return res.status(404).json({ error: 'Not found' });
    res.json(group);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const Account = require('../models/Account');
    const g = await Group.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!g) return res.status(404).json({ error: 'Not found' });
    const hasAccounts = await Account.exists({ companyId: req.companyId, group: g.name });
    if (hasAccounts) return res.status(400).json({ error: 'Cannot delete: accounts exist in this group' });
    await g.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
