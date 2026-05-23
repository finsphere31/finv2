import { useState, useEffect, useCallback } from 'react';
import api, { getErrorMsg, dateDisp, PLAN_COLORS, PLAN_LABELS } from '../../utils/api';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { Modal, PageLoader, EmptyState, ConfirmDialog, SearchInput, InfoBanner } from '../shared';

const PLANS = [
  { value:'trial',    label:'Trial',    days:30,  agents:2,   customers:100   },
  { value:'basic',    label:'Basic',    days:365, agents:5,   customers:500   },
  { value:'standard', label:'Standard', days:365, agents:15,  customers:2000  },
  { value:'premium',  label:'Premium',  days:365, agents:100, customers:99999 },
];
const BTYPE = ['Finance','NBFC','Micro Finance','Credit Society','Chit Fund','Other'];

// ─── Company Form ─────────────────────────────────────────────────────────────
function CompanyForm({ company, onSave, onClose }) {
  const blank = { name:'', adminUsername:'', adminPassword:'', email:'', mobile:'',
                  address:'', city:'', state:'', pincode:'', website:'', adminName:'',
                  businessType:'Finance', plan:'trial', subscriptionDays:'30', notes:'' };
  const [form, setForm]   = useState(company
    ? { ...blank, name:company.name, adminUsername:company.adminUsername, adminPassword:'',
        email:company.email||'', mobile:company.mobile||'', address:company.address||'',
        city:company.city||'', state:company.state||'', pincode:company.pincode||'',
        website:company.website||'', adminName:company.adminName||'',
        businessType:company.businessType||'Finance', plan:company.plan||'trial',
        notes:company.notes||'' }
    : blank);
  const [saving, setSaving] = useState(false);
  const [tab,    setTab]    = useState('basic');
  const toast = useToast();

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (company) delete payload.subscriptionDays; // use renewal flow instead
      if (company) await api.put(`/companies/${company._id}`, payload);
      else         await api.post('/companies', payload);
      toast.success(company ? 'Company updated' : 'Company created — defaults seeded');
      onSave();
    } catch (err) { toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };

  const TABS = [['basic','Basic Info'],['contact','Contact'],['admin','Admin & Security'],['plan','Plan']];

  return (
    <form onSubmit={handleSubmit}>
      {/* Tab bar */}
      <div className="flex border-b border-slate-200 px-5 bg-slate-50">
        {TABS.map(([t,l]) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={`px-4 py-3 text-xs font-semibold transition-colors border-b-2 -mb-px ${tab===t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="modal-body space-y-4">
        {tab === 'basic' && <>
          <div className="field"><label className="label">Company Name <span className="text-red-500">*</span></label>
            <input className="input" value={form.name} onChange={e=>f('name',e.target.value)} required placeholder="e.g. ABC Finance Pvt Ltd" /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="field"><label className="label">Business Type</label>
              <select className="select" value={form.businessType} onChange={e=>f('businessType',e.target.value)}>
                {BTYPE.map(b => <option key={b}>{b}</option>)}</select></div>
            <div className="field"><label className="label">City</label>
              <input className="input" value={form.city} onChange={e=>f('city',e.target.value)} placeholder="City" /></div>
            <div className="field"><label className="label">State</label>
              <input className="input" value={form.state} onChange={e=>f('state',e.target.value)} placeholder="State" /></div>
            <div className="field"><label className="label">Pincode</label>
              <input className="input" value={form.pincode} onChange={e=>f('pincode',e.target.value)} placeholder="Pincode" /></div>
          </div>
          <div className="field"><label className="label">Full Address</label>
            <textarea className="input h-16 resize-none" value={form.address} onChange={e=>f('address',e.target.value)} placeholder="Street address" /></div>
          <div className="field"><label className="label">Internal Notes (Super Admin only)</label>
            <textarea className="input h-16 resize-none" value={form.notes} onChange={e=>f('notes',e.target.value)} placeholder="e.g. referred by X, payment details..." /></div>
        </>}

        {tab === 'contact' && <>
          <div className="grid grid-cols-2 gap-4">
            <div className="field"><label className="label">Mobile</label>
              <input className="input" value={form.mobile} onChange={e=>f('mobile',e.target.value)} placeholder="+91 XXXXXXXXXX" /></div>
            <div className="field"><label className="label">Email</label>
              <input type="email" className="input" value={form.email} onChange={e=>f('email',e.target.value)} placeholder="company@email.com" /></div>
            <div className="field col-span-2"><label className="label">Website</label>
              <input className="input" value={form.website} onChange={e=>f('website',e.target.value)} placeholder="https://..." /></div>
          </div>
        </>}

        {tab === 'admin' && <>
          <div className="field"><label className="label">Admin Name (Display)</label>
            <input className="input" value={form.adminName} onChange={e=>f('adminName',e.target.value)} placeholder="Full name of admin" /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="field"><label className="label">Admin Username <span className="text-red-500">*</span></label>
              <input className="input" value={form.adminUsername} onChange={e=>f('adminUsername',e.target.value)} required placeholder="Login username" /></div>
            <div className="field"><label className="label">{company ? 'New Password (leave blank = no change)' : 'Password *'}</label>
              <input type="password" className="input" value={form.adminPassword} onChange={e=>f('adminPassword',e.target.value)} required={!company} placeholder={company ? '••••••••' : 'Min 4 chars'} /></div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 flex gap-2">
            <i className="fas fa-shield-alt mt-0.5" />
            <span>These credentials are used for the company admin login. Keep them secure.</span>
          </div>
        </>}

        {tab === 'plan' && <>
          {company ? (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700 flex gap-2">
              <i className="fas fa-info-circle mt-0.5" />
              <span>To change or renew subscription, use the <strong>Renew</strong> button on the company card.</span>
            </div>
          ) : (
            <>
              <div className="field"><label className="label">Select Plan</label>
                <div className="grid grid-cols-2 gap-3 mt-1">
                  {PLANS.map(p => (
                    <label key={p.value} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${form.plan===p.value ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                      <input type="radio" name="plan" value={p.value} checked={form.plan===p.value} onChange={()=>{f('plan',p.value);f('subscriptionDays',String(p.days));}} className="mt-0.5" />
                      <div>
                        <div className="font-semibold text-sm text-slate-800">{p.label}</div>
                        <div className="text-xs text-slate-500">{p.agents} agents · {p.customers===99999?'Unlimited':p.customers} customers</div>
                        <div className="text-xs text-slate-400">{p.days} days</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              <div className="field"><label className="label">Custom Duration (days)</label>
                <input type="number" className="input" value={form.subscriptionDays} onChange={e=>f('subscriptionDays',e.target.value)} min={1} /></div>
            </>
          )}
        </>}
      </div>

      <div className="modal-footer">
        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
          {company ? 'Update Company' : 'Create Company'}
        </button>
      </div>
    </form>
  );
}

// ─── Renew Modal ──────────────────────────────────────────────────────────────
function RenewModal({ company, onSave, onClose }) {
  const [plan, setPlan]   = useState(company.plan || 'basic');
  const [days, setDays]   = useState('365');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const isExpired = company.daysRemaining === 0;

  const handleRenew = async () => {
    setSaving(true);
    try {
      const r = await api.put(`/companies/${company._id}/subscription`, { plan, days: parseInt(days) });
      toast.success(r.data.message);
      onSave();
    } catch (err) { toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };

  return (
    <div className="modal-body space-y-5">
      {isExpired && (
        <InfoBanner type="danger" message="This company's subscription has expired. Renewing will reactivate access." />
      )}
      <div className="p-4 bg-slate-50 rounded-xl space-y-1">
        <div className="flex justify-between text-sm"><span className="text-slate-500">Company</span><span className="font-semibold">{company.name}</span></div>
        <div className="flex justify-between text-sm"><span className="text-slate-500">Current Plan</span><span className="font-semibold capitalize">{company.plan}</span></div>
        <div className="flex justify-between text-sm"><span className="text-slate-500">Expiry Date</span><span className={`font-semibold ${isExpired ? 'text-red-600' : 'text-slate-800'}`}>{dateDisp(company.subscriptionEnd?.split?.('T')?.[0] || company.subscriptionEnd)}</span></div>
        <div className="flex justify-between text-sm"><span className="text-slate-500">Days Remaining</span><span className={`font-bold ${isExpired ? 'text-red-600' : company.daysRemaining<=7 ? 'text-amber-600' : 'text-emerald-600'}`}>{isExpired ? 'EXPIRED' : `${company.daysRemaining} days`}</span></div>
      </div>

      <div className="field"><label className="label">New Plan</label>
        <div className="grid grid-cols-2 gap-2">
          {PLANS.map(p => (
            <label key={p.value} className={`flex items-start gap-2 p-3 rounded-xl border cursor-pointer transition-all text-sm ${plan===p.value ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
              <input type="radio" name="renew_plan" value={p.value} checked={plan===p.value} onChange={()=>{setPlan(p.value);setDays(String(p.days));}} className="mt-0.5" />
              <div>
                <div className="font-semibold">{p.label}</div>
                <div className="text-xs text-slate-400">{p.days}d · {p.agents} agents</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="field"><label className="label">Duration (days)</label>
          <input type="number" className="input" value={days} onChange={e=>setDays(e.target.value)} min={1} /></div>
        <div className="field"><label className="label">New Expiry Date (preview)</label>
          <div className="input bg-slate-50 text-slate-600 text-sm flex items-center">
            {days && !isNaN(days) ? (() => {
              const base = isExpired ? new Date() : new Date(company.subscriptionEnd);
              const nd   = new Date(base.getTime() + parseInt(days)*86400000);
              return nd.toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
            })() : '—'}
          </div>
        </div>
      </div>

      <div className="modal-footer px-0 pb-0">
        <button onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button onClick={handleRenew} disabled={saving} className="btn btn-success">
          {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <i className="fas fa-sync-alt" />}
          {isExpired ? 'Reactivate' : 'Renew Subscription'}
        </button>
      </div>
    </div>
  );
}

// ─── Company Stats Modal ──────────────────────────────────────────────────────
function StatsModal({ company, onClose }) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    api.get(`/companies/${company._id}/stats`).then(r=>setStats(r.data)).catch(()=>{});
  }, [company._id]);

  return (
    <div className="modal-body space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {[
          { label:'Customers',    value:stats?.customers   ?? '…', icon:'fa-users',       color:'text-blue-600 bg-blue-50' },
          { label:'Transactions', value:stats?.transactions?? '…', icon:'fa-exchange-alt', color:'text-emerald-600 bg-emerald-50' },
          { label:'Agents',       value:stats?.agents      ?? '…', icon:'fa-user-tie',     color:'text-purple-600 bg-purple-50' },
          { label:'Plan',         value:PLAN_LABELS[company.plan]||company.plan, icon:'fa-tag', color:'text-amber-600 bg-amber-50' },
        ].map(s => (
          <div key={s.label} className="p-4 bg-slate-50 rounded-xl">
            <div className={`w-8 h-8 ${s.color} rounded-lg flex items-center justify-center mb-2`}><i className={`fas ${s.icon} text-sm`}/></div>
            <div className="text-2xl font-bold text-slate-800">{s.value}</div>
            <div className="text-xs text-slate-400 font-medium">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="space-y-2 text-sm">
        {[
          ['Business Type', company.businessType],
          ['City', company.city],
          ['Mobile', company.mobile],
          ['Email', company.email],
          ['Website', company.website],
          ['Admin Name', company.adminName],
          ['Subscription Start', dateDisp(company.subscriptionStart?.split?.('T')?.[0])],
          ['Subscription End', dateDisp(company.subscriptionEnd?.split?.('T')?.[0])],
          ['Max Agents', company.maxAgents],
          ['Max Customers', company.maxCustomers === 99999 ? 'Unlimited' : company.maxCustomers],
        ].map(([k,v]) => v ? (
          <div key={k} className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-500">{k}</span>
            <span className="font-medium text-slate-800">{v}</span>
          </div>
        ) : null)}
        {company.notes && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
            <div className="font-semibold mb-1">Internal Notes</div>
            <div>{company.notes}</div>
          </div>
        )}
      </div>
      <div className="modal-footer px-0 pb-0"><button onClick={onClose} className="btn btn-secondary w-full">Close</button></div>
    </div>
  );
}

// ─── Suspend Modal ────────────────────────────────────────────────────────────
function SuspendModal({ company, onSave, onClose }) {
  const [reason, setReason] = useState(company.suspendReason || '');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const handleSuspend = async () => {
    setSaving(true);
    try {
      await api.delete(`/companies/${company._id}`, { data: { reason } });
      toast.success('Company suspended');
      onSave();
    } catch (err) { toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };
  const handleReactivate = async () => {
    setSaving(true);
    try {
      await api.put(`/companies/${company._id}`, { isActive: true, suspendReason: '' });
      toast.success('Company reactivated');
      onSave();
    } catch (err) { toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };

  return (
    <div className="modal-body space-y-4">
      {company.isActive
        ? <>
            <InfoBanner type="warn" message="Suspending will immediately block all logins for this company." />
            <div className="field"><label className="label">Reason for Suspension</label>
              <textarea className="input h-20 resize-none" value={reason} onChange={e=>setReason(e.target.value)} placeholder="e.g. Non-payment, policy violation..." /></div>
            <div className="modal-footer px-0 pb-0">
              <button onClick={onClose} className="btn btn-secondary">Cancel</button>
              <button onClick={handleSuspend} disabled={saving} className="btn btn-danger">
                {saving?'…':<><i className="fas fa-ban" /> Suspend Company</>}
              </button>
            </div>
          </>
        : <>
            <InfoBanner type="info" message={`This company is currently suspended${company.suspendReason ? `: "${company.suspendReason}"` : ''}.`} />
            <div className="modal-footer px-0 pb-0">
              <button onClick={onClose} className="btn btn-secondary">Cancel</button>
              <button onClick={handleReactivate} disabled={saving} className="btn btn-success">
                {saving?'…':<><i className="fas fa-check-circle" /> Reactivate Company</>}
              </button>
            </div>
          </>
      }
    </div>
  );
}

// ─── Main SuperAdmin Page ─────────────────────────────────────────────────────
export default function SuperAdminPage() {
  const [companies,   setCompanies]   = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [filterStatus,setFilterStatus]= useState('all');
  const [filterPlan,  setFilterPlan]  = useState('all');
  const [showForm,    setShowForm]    = useState(false);
  const [editing,     setEditing]     = useState(null);
  const [renewing,    setRenewing]    = useState(null);
  const [viewing,     setViewing]     = useState(null);
  const [suspending,  setSuspending]  = useState(null);
  const toast    = useToast();
  const { logout }= useAuth();

  const fetchAll = useCallback(async () => {
    try { setLoading(true); const r = await api.get('/companies'); setCompanies(r.data); }
    catch (err) { toast.error(getErrorMsg(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const onSave = () => { setShowForm(false); setEditing(null); setRenewing(null); setViewing(null); setSuspending(null); fetchAll(); };

  const filtered = companies.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !q || c.name.toLowerCase().includes(q) || c.adminUsername.toLowerCase().includes(q) || (c.city||'').toLowerCase().includes(q);
    const matchStatus = filterStatus === 'all' || (filterStatus === 'active' && c.isActive) || (filterStatus === 'inactive' && !c.isActive) || (filterStatus === 'expired' && c.daysRemaining === 0 && c.isActive);
    const matchPlan   = filterPlan === 'all' || c.plan === filterPlan;
    return matchSearch && matchStatus && matchPlan;
  });

  const stats = {
    total:   companies.length,
    active:  companies.filter(c => c.isActive).length,
    expired: companies.filter(c => c.daysRemaining === 0 && c.isActive).length,
    expiring:companies.filter(c => c.daysRemaining > 0 && c.daysRemaining <= 7).length,
    trial:   companies.filter(c => c.plan === 'trial').length,
  };

  const expiryColor = (c) => {
    if (!c.isActive) return 'badge-slate';
    if (c.daysRemaining === 0) return 'badge-red';
    if (c.daysRemaining <= 7) return 'badge-orange';
    return 'badge-green';
  };
  const expiryLabel = (c) => {
    if (!c.isActive) return 'Suspended';
    if (c.daysRemaining === 0) return 'Expired';
    if (c.daysRemaining <= 7) return `${c.daysRemaining}d left`;
    return `${c.daysRemaining}d`;
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Top Bar */}
      <header className="bg-[#111827] text-white sticky top-0 z-40 shadow-xl">
        <div className="max-w-screen-xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <i className="fas fa-chart-line text-white text-sm" />
            </div>
            <div>
              <div className="font-bold text-white leading-tight">FinSphere</div>
              <div className="text-[11px] text-slate-400 font-medium">Super Admin Console</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:flex items-center gap-1.5 text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 px-3 py-1.5 rounded-full font-semibold">
              <i className="fas fa-crown text-xs" />Super Admin
            </span>
            <button onClick={() => { if (window.confirm('Logout from Super Admin?')) logout(); }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all text-sm">
              <i className="fas fa-sign-out-alt" /><span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Alert for expiring/expired */}
        {(stats.expired > 0 || stats.expiring > 0) && (
          <InfoBanner
            type={stats.expired > 0 ? 'danger' : 'warn'}
            message={`${stats.expired > 0 ? `${stats.expired} company subscription(s) have expired. ` : ''}${stats.expiring > 0 ? `${stats.expiring} expiring within 7 days.` : ''}`}
          />
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label:'Total',    value:stats.total,   icon:'fa-building',        bg:'bg-blue-600'   },
            { label:'Active',   value:stats.active,  icon:'fa-check-circle',    bg:'bg-emerald-600'},
            { label:'Expired',  value:stats.expired, icon:'fa-clock',           bg:'bg-red-500'    },
            { label:'Expiring', value:stats.expiring,icon:'fa-exclamation-triangle', bg:'bg-amber-500' },
            { label:'Trial',    value:stats.trial,   icon:'fa-flask',           bg:'bg-purple-600' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
              <div className={`w-10 h-10 ${s.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                <i className={`fas ${s.icon} text-white text-sm`} />
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-800 leading-tight">{s.value}</div>
                <div className="text-xs text-slate-400 font-medium">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Table card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <h2 className="font-bold text-slate-800 text-lg flex-shrink-0">Companies</h2>
            <div className="flex flex-wrap gap-2 flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search name, username, city…" className="flex-1 min-w-[180px]" />
              <select className="select w-auto text-sm py-2" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}>
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="inactive">Suspended</option>
              </select>
              <select className="select w-auto text-sm py-2" value={filterPlan} onChange={e=>setFilterPlan(e.target.value)}>
                <option value="all">All Plans</option>
                {PLANS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
            <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn btn-primary flex-shrink-0">
              <i className="fas fa-plus" /><span className="hidden sm:inline">Add Company</span>
            </button>
          </div>

          {loading ? <PageLoader /> : filtered.length === 0 ? (
            <EmptyState icon="fa-building" title="No companies found" message="Try adjusting your filters or create a new company"
              action={<button onClick={() => setShowForm(true)} className="btn btn-primary">Add Company</button>} />
          ) : (
            <div className="table-wrap rounded-none">
              <table className="table">
                <thead><tr>
                  <th>Company</th>
                  <th>Admin Login</th>
                  <th>Contact</th>
                  <th>Plan</th>
                  <th>Subscription</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr></thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c._id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          {c.logo
                            ? <img src={c.logo} alt="" className="w-8 h-8 rounded-lg object-contain bg-slate-50 border border-slate-100 flex-shrink-0" />
                            : <div className="w-8 h-8 bg-blue-50 border border-blue-100 rounded-lg flex items-center justify-center flex-shrink-0"><i className="fas fa-building text-blue-400 text-xs" /></div>
                          }
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 text-sm truncate max-w-[140px]">{c.name}</div>
                            <div className="text-xs text-slate-400">{c.businessType}{c.city ? ` · ${c.city}` : ''}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="font-mono text-sm font-semibold text-slate-700">{c.adminUsername}</div>
                        {c.adminName && <div className="text-xs text-slate-400">{c.adminName}</div>}
                      </td>
                      <td>
                        <div className="text-xs text-slate-600">{c.mobile||'—'}</div>
                        <div className="text-xs text-slate-400 truncate max-w-[120px]">{c.email||''}</div>
                      </td>
                      <td>
                        <span className={`badge text-xs ${PLAN_COLORS[c.plan]||'badge-slate'}`}>{PLAN_LABELS[c.plan]||c.plan}</span>
                      </td>
                      <td>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          {dateDisp(c.subscriptionEnd?.split?.('T')?.[0] || c.subscriptionEnd)}
                        </div>
                        <span className={`badge text-[10px] mt-1 ${expiryColor(c)}`}>{expiryLabel(c)}</span>
                      </td>
                      <td>
                        <span className={`badge ${c.isActive ? 'badge-green' : 'badge-red'}`}>
                          {c.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={()=>setViewing(c)} className="btn btn-ghost btn-sm" title="View Details"><i className="fas fa-eye text-slate-500" /></button>
                          <button onClick={()=>{setEditing(c);setShowForm(true);}} className="btn btn-warning btn-sm" title="Edit"><i className="fas fa-edit" /></button>
                          <button onClick={()=>setRenewing(c)} className="btn btn-success btn-sm" title="Renew Subscription"><i className="fas fa-sync-alt" /></button>
                          <button onClick={()=>setSuspending(c)} className={`btn btn-sm ${c.isActive?'btn-danger':'btn-secondary'}`} title={c.isActive?'Suspend':'Reactivate'}>
                            <i className={`fas ${c.isActive?'fa-ban':'fa-check-circle'}`} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-400 font-medium">
            Showing {filtered.length} of {companies.length} companies
          </div>
        </div>
      </div>

      {/* Modals */}
      <Modal isOpen={showForm} onClose={()=>{setShowForm(false);setEditing(null);}} title={editing?`Edit: ${editing.name}`:'Create New Company'} size="lg">
        <CompanyForm company={editing} onSave={onSave} onClose={()=>{setShowForm(false);setEditing(null);}} />
      </Modal>

      <Modal isOpen={!!renewing} onClose={()=>setRenewing(null)} title={`Renew: ${renewing?.name}`}>
        {renewing && <RenewModal company={renewing} onSave={onSave} onClose={()=>setRenewing(null)} />}
      </Modal>

      <Modal isOpen={!!viewing} onClose={()=>setViewing(null)} title={`Details: ${viewing?.name}`}>
        {viewing && <StatsModal company={viewing} onClose={()=>setViewing(null)} />}
      </Modal>

      <Modal isOpen={!!suspending} onClose={()=>setSuspending(null)} title={suspending?.isActive?`Suspend: ${suspending?.name}`:`Reactivate: ${suspending?.name}`}>
        {suspending && <SuspendModal company={suspending} onSave={onSave} onClose={()=>setSuspending(null)} />}
      </Modal>
    </div>
  );
}
