require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const companyRoutes = require('./routes/companies');
const customerRoutes = require('./routes/customers');
const accountRoutes = require('./routes/accounts');
const transactionRoutes = require('./routes/transactions');
const agentRoutes = require('./routes/agents');
const groupRoutes = require('./routes/groups');
const accountTypeRoutes = require('./routes/accountTypes');
const reportRoutes = require('./routes/reports');
const settingRoutes = require('./routes/settings');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Connect MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB Error:', err));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/account-types', accountTypeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));



const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`FinSphere Server running on port ${PORT}`));
