const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');
const { authMiddleware, tenantGuard } = require('../middleware/auth');

// GET all customers for company
router.get('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { search } = req.query;
    let query = { companyId: req.companyId };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { custNo: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } }
      ];
    }
    const customers = await Customer.find(query).sort({ createdAt: -1 });
    res.json(customers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create customer
router.post('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { name, mobile, address } = req.body;

    // Check duplicate name
    const exists = await Customer.findOne({
      companyId: req.companyId,
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
    });
    if (exists) return res.status(400).json({ error: 'Customer name already exists' });

    // Generate custNo
    const count = await Customer.countDocuments({ companyId: req.companyId });
    const custNo = 'DR' + String(count + 1).padStart(4, '0');

    const customer = new Customer({
      companyId: req.companyId,
      custNo,
      name: name.trim(),
      mobile: mobile || '',
      address: address || '',
      createdBy: req.user.role === 'agent' ? req.user.agentId : 'admin'
    });
    await customer.save();
    res.status(201).json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update customer
router.put('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const { name, mobile, address } = req.body;
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      { name, mobile, address },
      { new: true }
    );
    if (!customer) return res.status(404).json({ error: 'Not found' });
    res.json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE customer
router.delete('/:id', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const Account = require('../models/Account');
    const hasBalance = await Account.findOne({ companyId: req.companyId, custId: req.params.id, balance: { $ne: 0 } });
    if (hasBalance) return res.status(400).json({ error: 'Customer has accounts with balance' });

    await Customer.findOneAndDelete({ _id: req.params.id, companyId: req.companyId });
    await Account.deleteMany({ companyId: req.companyId, custId: req.params.id });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
