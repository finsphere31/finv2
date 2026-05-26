const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const Company = require('../models/Company');
const Agent   = require('../models/Agent');

// ── Super Admin Login ──────────────────────────────────────────────────────────
router.post('/superadmin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (username === process.env.SUPER_ADMIN_USERNAME && password === process.env.SUPER_ADMIN_PASSWORD) {
      const token = jwt.sign({ role: 'superadmin', username }, process.env.JWT_SECRET, { expiresIn: '24h' });
      return res.json({ token, role: 'superadmin', username, companyName: 'Super Admin Panel' });
    }
    return res.status(401).json({ error: 'Invalid credentials' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Company Admin / Agent Login ────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { companyId, username, password } = req.body;
    if (!companyId) return res.status(400).json({ error: 'Please select a company' });

    const company = await Company.findById(companyId);
    if (!company)          return res.status(404).json({ error: 'Company not found' });
    if (!company.isActive) return res.status(403).json({ error: 'Company is suspended. Please contact support.' });

    // Check subscription expiry
    if (company.isExpired) {
      return res.status(403).json({
        error: 'Subscription expired',
        code: 'SUBSCRIPTION_EXPIRED',
        expiredOn: company.subscriptionEnd
      });
    }

    // ── Admin login ──
    if (username.toLowerCase() === company.adminUsername.toLowerCase()) {
      const match = await bcrypt.compare(password, company.adminPasswordHash);
      if (!match) return res.status(401).json({ error: 'Invalid username or password' });

      const token = jwt.sign(
        { role: 'admin', companyId: company._id.toString(), username: company.adminUsername, companyName: company.name },
        process.env.JWT_SECRET,
        { expiresIn: '12h' }
      );
      return res.json({
        token, role: 'admin',
        username: company.adminUsername,
        companyId: company._id,
        companyName: company.name,
        logo: company.logo,
        plan: company.plan,
        daysRemaining: company.daysRemaining
      });
    }

    // ── Agent login ──
    const agent = await Agent.findOne({
      companyId: company._id,
      username: { $regex: new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g,'')}$`, 'i') },
      isActive: true
    });
    if (!agent) return res.status(401).json({ error: 'Invalid username or password' });

    const match = await bcrypt.compare(password, agent.passwordHash);
    if (!match) return res.status(401).json({ error: 'Invalid username or password' });

    const token = jwt.sign(
      { role: 'agent', companyId: company._id.toString(), agentId: agent._id.toString(), username: agent.username, companyName: company.name },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );
    return res.json({
      token, role: 'agent',
      username: agent.username,
      agentId: agent._id,
      companyId: company._id,
      companyName: company.name,
      logo: company.logo,
      plan: company.plan,
      daysRemaining: company.daysRemaining,
      assignedAccounts: agent.assignedAccounts || []
    });

  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── List active companies for login dropdown ───────────────────────────────────
router.get('/companies', async (req, res) => {
  try {
    const companies = await Company.find({ isActive: true }, 'name _id logo city plan subscriptionEnd');
    // Add daysRemaining in response
    const result = companies.map(c => ({
      _id: c._id, name: c.name, logo: c.logo, city: c.city,
      plan: c.plan, daysRemaining: c.daysRemaining
    }));
    res.json(result);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
