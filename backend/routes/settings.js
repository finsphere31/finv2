const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Company = require('../models/Company');
const { authMiddleware, tenantGuard, companyAdminOnly } = require('../middleware/auth');

// GET company settings
router.get('/', authMiddleware, tenantGuard, async (req, res) => {
  try {
    const company = await Company.findById(req.companyId).select('-adminPasswordHash');
    if (!company) return res.status(404).json({ error: 'Company not found' });
    res.json(company);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT update org details
router.put('/org', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { name, adminName, mobile, email, city, address, logo } = req.body;
    const company = await Company.findByIdAndUpdate(
      req.companyId,
      { name, adminName, mobile, email, city, address, logo },
      { new: true }
    ).select('-adminPasswordHash');
    res.json(company);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT update security (username/password)
router.put('/security', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { adminUsername, adminPassword } = req.body;
    const update = { adminUsername };
    if (adminPassword && adminPassword.length >= 4) {
      update.adminPasswordHash = await bcrypt.hash(adminPassword, 10);
    }
    await Company.findByIdAndUpdate(req.companyId, update);
    res.json({ message: 'Security settings updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT update recovery info
router.put('/recovery', authMiddleware, tenantGuard, companyAdminOnly, async (req, res) => {
  try {
    const { recoveryMobile, recoveryEmail } = req.body;
    await Company.findByIdAndUpdate(req.companyId, { recoveryMobile, recoveryEmail });
    res.json({ message: 'Recovery info updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
