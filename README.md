<<<<<<< HEAD
# FinSphere — Professional Multi-Tenant Finance Management System

## What Was Fixed & Added in This Update

### 🔐 Login Page
- Company selection now shows **logo, plan badge, days remaining** per company
- Show/hide password toggle
- Expiry warning shown inline before login
- Blocks login with clear error if subscription expired

### 👑 Super Admin Console
- **Create Company**: 4-tab form (Basic Info, Contact, Admin & Security, Plan)
- **Company Table**: Business type, city, plan badge, expiry date, days remaining
- **Renew Subscription**: Change plan + custom days, preview new expiry date
- **View Details**: Stats modal (customers, transactions, agents) + all fields
- **Suspend / Reactivate**: With reason field
- **Filter**: By status (Active / Expired / Suspended) + by plan
- Expiry alert banner when companies are expired or expiring soon

### 📋 Company Model (New Fields)
- `state`, `pincode`, `website`, `businessType`
- `plan` (trial/basic/standard/premium)
- `subscriptionStart`, `subscriptionEnd`
- `maxAgents`, `maxCustomers`
- `notes` (internal super admin notes)
- `suspendReason`
- Virtual: `isExpired`, `daysRemaining`

### 🏢 Company App (Tenant)
- Sidebar shows plan badge + expiry warning when ≤ 7 days
- App layout shows banner when subscription is expired or about to expire
- Settings → Subscription tab shows plan details

### 📊 Reports (9 Total)
1. Customer List
2. Day Book
3. Balance Book (customer-wise)
4. Accounts Balance (type-wise)
5. Ledger (with account selector)
6. Loans Report
7. Receipts & Payments (Schedule)
8. Profit & Loss
9. Balance Sheet

---

## Quick Start

### 1. Backend

```bash
cd finsphere/backend
npm install
```

Edit `.env`:
```env
PORT=5000
MONGODB_URI=mongodb+srv://prabhudesai08_db_user:AMRfsHDBNAOi8vPM@cluster0.1poj5pv.mongodb.net/finsphere
JWT_SECRET=finsphere_jwt_secret_2024
SUPER_ADMIN_USERNAME=admin
SUPER_ADMIN_PASSWORD=admin123
```

```bash
npm run dev
```

### 2. Frontend

```bash
cd finsphere/frontend
npm install
npm start
```

### 3. Login

| Role | URL | Credentials |
|------|-----|-------------|
| Super Admin | http://localhost:3000 → Super Admin tab | admin / admin123 |
| Company Admin | http://localhost:3000 → Company tab | (set when creating company) |
| Agent | http://localhost:3000 → Company tab | (set by company admin) |

---

## Plans & Limits

| Plan | Agents | Customers | Duration |
|------|--------|-----------|----------|
| Trial | 2 | 100 | 30 days |
| Basic | 5 | 500 | 365 days |
| Standard | 15 | 2000 | 365 days |
| Premium | 100 | Unlimited | 365 days |

---

## Project Structure

```
finsphere/
├── backend/
│   ├── models/          Company, Customer, Account, Transaction, Agent, Group, AccountType
│   ├── routes/          auth, companies, customers, accounts, transactions, agents, groups, accountTypes, settings, reports
│   ├── middleware/      auth.js (JWT + tenant isolation)
│   ├── server.js
│   └── .env
│
└── frontend/src/
    ├── components/
    │   ├── auth/            LoginPage
    │   ├── dashboard/       Dashboard, SuperAdminPage
    │   ├── customers/       CustomersPage
    │   ├── transactions/    TransactionsPage, AdjustmentPage
    │   ├── reports/         ReportsPage (9 reports)
    │   ├── agents/          AgentsPage
    │   ├── master/          MasterPage, GroupsPage, AccountTypesPage
    │   ├── settings/        SettingsPage
    │   └── shared/          Modal, Spinner, Table, Badges, StatCard, etc.
    ├── contexts/            AuthContext, ToastContext
    ├── utils/               api.js (Axios + helpers)
    └── App.jsx
```
=======
# finspherev1
>>>>>>> 334e7e925b46f4390d6b6c7d7693effba21bb3ee
"# finv2" 
