import React, { useState, useEffect, useCallback } from 'react';
import { Pencil } from 'lucide-react';
import api, { fmt, dateDisp, dateNow, getErrorMsg } from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal, PageLoader, EmptyState, PageHeader, ConfirmDialog, SearchInput, StatusBadge } from '../shared';

/* ── Open Account Form ─────────────────────────────────────────────────────── */
function OpenAccountForm({ customerId, onSave, onClose }) {
  const [types, setTypes] = useState([]);
  const [form, setForm] = useState({
    typeName: '',
    opDate: dateNow() || new Date().toISOString().split('T')[0],

    // Loan Fields
    roi: '',
    period: '',
    periodType: 'months',
    maturityDate: '',
    guarantor: '',
    depositType: '',

    // Pigmy Fields
    collectorName: '',
    dailyAmount: ''
  });

  const [isLoan, setIsLoan] = useState(false);
  const [isDeposit, setIsDeposit] = useState(false);
  const [isPigmy, setIsPigmy] = useState(false);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // Fetch account types on mount
  useEffect(() => {
    api.get('/account-types')
      .then(r => setTypes(r.data))
      .catch(() => { });
  }, []);

  // Set type layout and sanitize conflicting state values
  useEffect(() => {
    if (!form.typeName) {
      setIsLoan(false);
      setIsDeposit(false);
      setIsPigmy(false);
      return;
    }

    const t = types.find(x => x.name === form.typeName);
    const type = form.typeName.toLowerCase();
    const group = (t?.group || '').toLowerCase();

    const loanForm = group.includes('loan') || type.includes('loan');
    const pigmyForm = type.includes('pigmy') || type.includes('pigmy account');
    const depositForm = type.includes('rd') || type.includes('fd') || type.includes('savings') || type.includes('current');

    setIsLoan(loanForm);
    setIsDeposit(depositForm);
    setIsPigmy(pigmyForm);

    // Clean up alternative variant fields if type changes mid-fill
    setForm(p => ({
      ...p,
      ...(!loanForm && { guarantor: '' }),
      ...(!(depositForm || pigmyForm) && { roi: '', period: '', periodType: 'months', maturityDate: '', depositType: '', collectorName: '', dailyAmount: '' }),
      ...(!pigmyForm && { collectorName: '', dailyAmount: '' })
    }));
  }, [form.typeName, types]);

  // Handle dynamic maturity date computations
  useEffect(() => {
    if (!form.opDate || !form.period) {
      setForm(f => ({ ...f, maturityDate: '' }));
      return;
    }

    const d = new Date(form.opDate);
    const n = parseInt(form.period, 10);
    if (isNaN(n)) return;

    if (form.periodType === 'days') d.setDate(d.getDate() + n);
    else if (form.periodType === 'months') d.setMonth(d.getMonth() + n);
    else d.setFullYear(d.getFullYear() + n);

    setForm(f => ({ ...f, maturityDate: d.toISOString().split('T')[0] }));
  }, [form.opDate, form.period, form.periodType]);

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const submit = async e => {
    e.preventDefault();
    if (!form.typeName) return toast.error('Select account type');
    if (isPigmy && !form.collectorName) return toast.error('Collector name required');
    if (isPigmy && !form.dailyAmount) return toast.error('Daily amount required');
    if (isDeposit && !isPigmy && !form.roi) return toast.error('Interest rate required for deposit');
    if (isDeposit && !isPigmy && !form.period) return toast.error('Duration required for deposit');

    setSaving(true);
    try {
      const payload = { custId: customerId, typeName: form.typeName, opDate: form.opDate };

      if (isLoan && !isDeposit) {
        Object.assign(payload, {
          roi: form.roi,
          period: form.period,
          periodType: form.periodType,
          maturityDate: form.maturityDate,
          guarantor: form.guarantor
        });
      }

      if (isDeposit && !isPigmy) {
        Object.assign(payload, {
          roi: form.roi,
          period: form.period,
          periodType: form.periodType,
          maturityDate: form.maturityDate,
          guarantor: form.guarantor,
          depositType: form.depositType
        });
      }

      if (isPigmy) {
        Object.assign(payload, {
          collectorName: form.collectorName,
          dailyAmount: form.dailyAmount
        });
      }

      const r = await api.post('/accounts', payload);
      onSave(r.data);
    } catch (err) {
      toast.error(getErrorMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="modal-body space-y-4 p-4 bg-white">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Account Type *</label>
          <select className="select" value={form.typeName} onChange={e => f('typeName', e.target.value)} required>
            <option value="">Select type…</option>
            {types.map(t => <option key={t._id} value={t.name}>{t.name} ({t.prefix})</option>)}
          </select>
        </div>
        <div>
          <label className="label">Opening Date *</label>
          <input type="date" className="input" value={form.opDate} onChange={e => f('opDate', e.target.value)} required />
        </div>
      </div>

      {/* Loan Details Section */}
      {isLoan && !isDeposit && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-red-700 uppercase tracking-wide">Loan Details</div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Interest Rate (%)</label>
              <input type="number" step="0.01" className="input" value={form.roi} onChange={e => f('roi', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Guarantor</label>
              <input className="input" value={form.guarantor} onChange={e => f('guarantor', e.target.value)} placeholder="Guarantor name" />
            </div>
            <div>
              <label className="label">Duration</label>
              <input type="number" className="input" value={form.period} onChange={e => f('period', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Period Type</label>
              <select className="select" value={form.periodType} onChange={e => f('periodType', e.target.value)}>
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>
          </div>
          {form.maturityDate && (
            <div className="text-xs text-red-700 font-semibold flex items-center gap-1">
              <i className="fas fa-calendar-check" /> Maturity: {dateDisp(form.maturityDate)}
            </div>
          )}
        </div>
      )}

      {/* Deposit Details Section */}
      {isDeposit && !isPigmy && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-blue-700 uppercase tracking-wide">Deposit Details</div>

          <div>
            <label className="label">Deposit Type</label>
            <select className="select" value={form.depositType} onChange={e => f('depositType', e.target.value)}>
              <option value="">Select deposit type…</option>
              <option value="RD">RD (Recurring Deposit)</option>
              <option value="FD">FD (Fixed Deposit)</option>
              <option value="Savings">Savings</option>
              <option value="Current">Current</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Interest Rate (%)</label>
              <input type="number" step="0.01" className="input" value={form.roi} onChange={e => f('roi', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Nominee Name</label>
              <input className="input" value={form.guarantor} onChange={e => f('guarantor', e.target.value)} placeholder="Nominee name" />
            </div>
            <div>
              <label className="label">Duration</label>
              <input type="number" className="input" value={form.period} onChange={e => f('period', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Period Type</label>
              <select className="select" value={form.periodType} onChange={e => f('periodType', e.target.value)}>
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>
          </div>
          {form.maturityDate && (
            <div className="text-xs text-blue-700 font-semibold flex items-center gap-1">
              <i className="fas fa-calendar-check" /> Maturity: {dateDisp(form.maturityDate)}
            </div>
          )}
        </div>
      )}

      {/* Pigmy Details Section */}
      {isPigmy && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-blue-700 uppercase tracking-wide">Pigmy Details</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Collector Name</label>
              <input className="input" value={form.collectorName} onChange={e => f('collectorName', e.target.value)} placeholder="Collector name" />
            </div>
            <div>
              <label className="label">Daily Amount</label>
              <input type="number" min="1" className="input" value={form.dailyAmount} onChange={e => f('dailyAmount', e.target.value)} placeholder="Daily amount" />
            </div>
            <div>
              <label className="label">Interest Rate (%)</label>
              <input type="number" step="0.01" className="input" value={form.roi} onChange={e => f('roi', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Duration</label>
              <input type="number" className="input" value={form.period} onChange={e => f('period', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Period Type</label>
              <select className="select" value={form.periodType} onChange={e => f('periodType', e.target.value)}>
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>
          </div>
          {form.maturityDate && (
            <div className="text-xs text-blue-700 font-semibold flex items-center gap-1">
              <i className="fas fa-calendar-check" /> Maturity: {dateDisp(form.maturityDate)}
            </div>
          )}
        </div>
      )}

      <div className="modal-footer px-0 pb-0 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button type="submit" disabled={saving} className="btn btn-primary flex items-center gap-2">
          {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
          Open Account
        </button>
      </div>
    </form>
  );
}

/* ── Edit Account Form ─────────────────────────────────────────────────────── */
function EditAccountForm({ account, onSave, onClose }) {
  const [types, setTypes] = useState([]);
  const [form, setForm] = useState({
    typeName: account?.type || '',
    opDate: account?.opDate || '',
    roi: account?.roi || '',
    period: account?.period || '',
    periodType: account?.periodType || 'months',
    maturityDate: account?.maturityDate || '',
    guarantor: account?.guarantor || '',
    depositType: account?.depositType || ''
  });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    api.get('/account-types').then(r => setTypes(r.data)).catch(() => { });
  }, []);

  // Automatically recalculate edit-context maturity dates
  useEffect(() => {
    if (!form.opDate || !form.period) return;
    const d = new Date(form.opDate);
    const n = parseInt(form.period, 10);
    if (isNaN(n)) return;

    if (form.periodType === 'days') d.setDate(d.getDate() + n);
    else if (form.periodType === 'months') d.setMonth(d.getMonth() + n);
    else d.setFullYear(d.getFullYear() + n);

    setForm(f => ({ ...f, maturityDate: d.toISOString().split('T')[0] }));
  }, [form.opDate, form.period, form.periodType]);

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        type: form.typeName,
        opDate: form.opDate,
        roi: form.roi,
        period: form.period,
        periodType: form.periodType,
        maturityDate: form.maturityDate,
        guarantor: form.guarantor,
        depositType: form.depositType
      };
      const r = await api.put(`/accounts/${account._id}`, payload);
      onSave(r.data);
    } catch (err) {
      toast.error(getErrorMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const isLoan = (account?.group || '').toLowerCase().includes('loan') || form.typeName.toLowerCase().includes('loan');
  const isDeposit = (account?.type || form.typeName || '').toLowerCase().includes('rd') || 
                     (account?.type || form.typeName || '').toLowerCase().includes('fd') ||
                     (account?.type || form.typeName || '').toLowerCase().includes('savings') ||
                     (account?.type || form.typeName || '').toLowerCase().includes('current');
  const isPigmy = (account?.type || form.typeName || '').toLowerCase().includes('pigmy');

  return (
    <form onSubmit={submit} className="modal-body space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Account Type</label>
          <select className="select" value={form.typeName} onChange={e => f('typeName', e.target.value)}>
            <option value="">Select type…</option>
            {types.map(t => <option key={t._id} value={t.name}>{t.name} ({t.prefix})</option>)}
          </select>
        </div>
        <div>
          <label className="label">Opening Date</label>
          <input type="date" className="input" value={form.opDate} onChange={e => f('opDate', e.target.value)} required />
        </div>
      </div>

      {/* Loan Details Section */}
      {isLoan && !isDeposit && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-red-700 uppercase tracking-wide">Loan Details</div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Interest Rate (%)</label>
              <input type="number" step="0.01" className="input" value={form.roi} onChange={e => f('roi', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Guarantor</label>
              <input className="input" value={form.guarantor} onChange={e => f('guarantor', e.target.value)} placeholder="Guarantor name" />
            </div>
            <div>
              <label className="label">Duration</label>
              <input type="number" className="input" value={form.period} onChange={e => f('period', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Period Type</label>
              <select className="select" value={form.periodType} onChange={e => f('periodType', e.target.value)}>
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>
          </div>
          {form.maturityDate && (
            <div className="text-xs text-red-700 font-semibold flex items-center gap-1">
              <i className="fas fa-calendar-check" /> Maturity: {dateDisp(form.maturityDate)}
            </div>
          )}
        </div>
      )}

      {/* Deposit Details Section */}
      {isDeposit && !isPigmy && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-blue-700 uppercase tracking-wide">Deposit Details</div>

          <div>
            <label className="label">Deposit Type</label>
            <select className="select" value={form.depositType} onChange={e => f('depositType', e.target.value)}>
              <option value="">Select deposit type…</option>
              <option value="RD">RD (Recurring Deposit)</option>
              <option value="FD">FD (Fixed Deposit)</option>
              <option value="Savings">Savings</option>
              <option value="Current">Current</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Interest Rate (%)</label>
              <input type="number" step="0.01" className="input" value={form.roi} onChange={e => f('roi', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Nominee Name</label>
              <input className="input" value={form.guarantor} onChange={e => f('guarantor', e.target.value)} placeholder="Nominee name" />
            </div>
            <div>
              <label className="label">Duration</label>
              <input type="number" className="input" value={form.period} onChange={e => f('period', e.target.value)} placeholder="e.g. 12" />
            </div>
            <div>
              <label className="label">Period Type</label>
              <select className="select" value={form.periodType} onChange={e => f('periodType', e.target.value)}>
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>
          </div>

          {form.maturityDate && (
            <div className="text-xs text-blue-700 font-semibold flex items-center gap-1">
              <i className="fas fa-calendar-check" /> Maturity: {dateDisp(form.maturityDate)}
            </div>
          )}
        </div>
      )}

      <div className="modal-footer px-0 pb-0 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button type="submit" disabled={saving} className="btn btn-primary flex items-center gap-2">
          {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
          Save Changes
        </button>
      </div>
    </form>
  );
}

/* ── Customer Profile Modal ────────────────────────────────────────────────── */
function CustomerProfile({ customer, onClose, onGoToTrans, isAdmin }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddAcc, setShowAddAcc] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const r = await api.get(`/accounts?custId=${customer._id}`);
      setAccounts(r.data);
    } catch (err) {
      toast.error(getErrorMsg(err));
    } finally {
      setLoading(false);
    }
  }, [customer._id]);

  useEffect(() => { load(); }, [load]);

  const toggleStatus = async acc => {
    const s = acc.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/accounts/${acc._id}/status`, { status: s });
      toast.success(`Account ${s}`);
      load();
    } catch (err) {
      toast.error(getErrorMsg(err));
    }
  };

  const deleteAcc = async id => {
    if (!window.confirm('Permanently delete this account?')) return;
    try {
      await api.delete(`/accounts/${id}`);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(getErrorMsg(err));
    }
  };

  const openEditAccount = (account) => {
    setSelectedAccount(account);
    setShowEditModal(true);
  };

  const handleEditSave = (updatedAccount) => {
    setAccounts(p => p.map(a => a._id === updatedAccount._id ? updatedAccount : a));
    setShowEditModal(false);
    setSelectedAccount(null);
    toast.success('Account updated');
  };

  const visible = accounts.filter(a => showInactive || a.status === 'active');
  const total = visible.reduce((s, a) => s + (a.balance || 0), 0);

  return (
    <>
      <div className="modal-body space-y-4">
        {/* Customer info strip */}
        <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <i className="fas fa-user text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-slate-800 text-lg leading-tight">{customer.name}</div>
            <div className="text-sm text-slate-500 mt-0.5">{customer.custNo} &nbsp;·&nbsp; {customer.mobile || 'No mobile'}</div>
            {customer.address && <div className="text-xs text-slate-400 mt-0.5 truncate">{customer.address}</div>}
          </div>
          <div className="text-right flex-shrink-0">
            <div className={`text-xl font-bold font-mono leading-tight ${total >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{fmt.format(total)}</div>
            <div className="text-xs text-slate-400 mt-0.5">Total Balance</div>
          </div>
        </div>

        {/* Accounts header */}
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-700 text-sm">Accounts <span className="text-slate-400">({visible.length})</span></span>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer select-none">
              <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} className="rounded" /> Show Inactive
            </label>
            <button onClick={() => setShowAddAcc(v => !v)} className="btn btn-primary btn-sm">
              <i className="fas fa-plus" /> Open Account
            </button>
          </div>
        </div>

        {/* Add Account Inline Form */}
        {showAddAcc && (
          <div className="border border-blue-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-blue-50 px-4 py-2 text-blue-700 font-semibold text-sm">Open New Account</div>
            <OpenAccountForm
              customerId={customer._id}
              onSave={acc => { setShowAddAcc(false); load(); toast.success(`Account ${acc.accNo} created`); }}
              onClose={() => setShowAddAcc(false)}
            />
          </div>
        )}

        {/* Accounts list */}
        {loading ? (
          <div className="flex justify-center py-8"><span className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>
        ) : visible.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-sm"><i className="fas fa-folder-open text-2xl mb-2 block" />{showInactive ? 'No accounts' : 'No active accounts'}</div>
        ) : (
          <div className="space-y-2">
            {visible.map(acc => {
              const isLoanAccount = (acc.group || '').toLowerCase().includes('loan') || (acc.type || '').toLowerCase().includes('loan');
              const isInactive = acc.status !== 'active';
              return (
                <div key={acc._id} className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all ${isInactive ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200 hover:border-blue-200 hover:shadow-sm'}`}>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${isLoanAccount ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                    {acc.type?.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-slate-700 font-mono">{acc.accNo}</div>
                    <div className="text-xs text-slate-400">{acc.type} &nbsp;·&nbsp; {dateDisp(acc.opDate)}</div>
                    {isLoanAccount && acc.maturityDate && <div className="text-xs text-amber-600 mt-0.5"><i className="fas fa-calendar-alt mr-1" />Maturity: {dateDisp(acc.maturityDate)}</div>}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className={`font-bold font-mono text-sm ${isLoanAccount ? 'text-red-500' : 'text-emerald-600'}`}>{fmt.format(acc.balance)}</div>
                    <StatusBadge status={acc.status} />
                    <div className="flex gap-1">
                      {!isInactive && (
                        <button onClick={() => onGoToTrans(acc._id)} className="btn btn-primary btn-sm" title="Transaction">
                          <i className="fas fa-exchange-alt" />
                        </button>
                      )}
                      {isAdmin && (
                        <>
                          <button onClick={() => toggleStatus(acc)} className={`btn btn-sm ${isInactive ? 'btn-secondary' : 'btn-outline'}`} title={isInactive ? 'Activate' : 'Deactivate'}>
                            <i className={`fas ${isInactive ? 'fa-check' : 'fa-ban'}`} />
                          </button>
                          <button onClick={() => openEditAccount(acc)} className="btn btn-warning btn-sm" title="Edit">
                            <Pencil size={14} />
                          </button>
                          <button onClick={() => deleteAcc(acc._id)} className="btn btn-danger btn-sm" title="Delete">
                            <i className="fas fa-trash" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Account Modal Wrapper */}
      <Modal isOpen={showEditModal} onClose={() => { setShowEditModal(false); setSelectedAccount(null); }} title="Edit Account">
        {selectedAccount && <EditAccountForm account={selectedAccount} onSave={handleEditSave} onClose={() => { setShowEditModal(false); setSelectedAccount(null); }} />}
      </Modal>
    </>
  );
}

/* ── Customer Form ─────────────────────────────────────────────────────────── */
function CustomerForm({ customer, onSave, onClose }) {
  const [form, setForm] = useState({ name: customer?.name || '', mobile: customer?.mobile || '', address: customer?.address || '' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = customer ? await api.put(`/customers/${customer._id}`, form) : await api.post('/customers', form);
      onSave(r.data, customer ? 'update' : 'create');
    } catch (err) {
      toast.error(getErrorMsg(err));
    } finally {
      setSaving(false);
    }
  };
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <form onSubmit={submit} className="modal-body space-y-4">
      <div>
        <label className="label">Full Name *</label>
        <input className="input" value={form.name} onChange={e => f('name', e.target.value)} required placeholder="Customer's full name" />
      </div>
      <div>
        <label className="label">Mobile</label>
        <input className="input" value={form.mobile} onChange={e => f('mobile', e.target.value)} placeholder="Mobile number" />
      </div>
      <div>
        <label className="label">Address</label>
        <textarea className="input h-20 resize-none" value={form.address} onChange={e => f('address', e.target.value)} placeholder="Full address" />
      </div>
      <div className="modal-footer px-0 pb-0 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button type="submit" disabled={saving} className="btn btn-primary flex items-center gap-2">
          {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
          {customer ? 'Update Customer' : 'Create Customer'}
        </button>
      </div>
    </form>
  );
}

/* ── Main CustomersPage ────────────────────────────────────────────────────── */
export default function CustomersPage({ onNavigate }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [profile, setProfile] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const { isAdmin } = useAuth();
  const toast = useToast();

  const load = useCallback(async (q = '') => {
    try {
      setLoading(true);
      const r = await api.get(`/customers${q ? `?search=${encodeURIComponent(q)}` : ''}`);
      setCustomers(r.data);
    } catch (err) {
      toast.error(getErrorMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => load(search), 350);
    return () => clearTimeout(t);
  }, [search, load]);

  const handleSave = (data, type) => {
    if (type === 'create') setCustomers(p => [data, ...p]);
    else setCustomers(p => p.map(c => c._id === data._id ? data : c));
    setShowForm(false);
    setEditing(null);
    toast.success(type === 'create' ? 'Customer created' : 'Customer updated');
  };

  const handleDelete = async id => {
    try {
      await api.delete(`/customers/${id}`);
      setCustomers(p => p.filter(c => c._id !== id));
      toast.success('Customer deleted');
    } catch (err) {
      toast.error(getErrorMsg(err));
    }
    setConfirm(null);
  };

  const goToTrans = accId => {
    setProfile(null);
    onNavigate('transactions', { preSelectAccId: accId });
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle={`${customers.length} total customers`}
        actions={isAdmin && (
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn btn-primary">
            <i className="fas fa-user-plus" /> Add Customer
          </button>
        )}
      />

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, ID, or mobile…" className="max-w-md" />
        </div>

        {loading ? (
          <PageLoader />
        ) : customers.length === 0 ? (
          <EmptyState
            icon="fa-users"
            title="No customers yet"
            message="Add your first customer to get started"
            action={isAdmin && <button onClick={() => setShowForm(true)} className="btn btn-primary">Add Customer</button>}
          />
        ) : (
          <div className="table-wrap rounded-none">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Mobile</th>
                  <th>Address</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map(c => (
                  <tr key={c._id}>
                    <td><span className="badge badge-blue font-mono text-xs">{c.custNo}</span></td>
                    <td><span className="font-semibold text-slate-800">{c.name}</span></td>
                    <td className="text-slate-500 text-sm">{c.mobile || '—'}</td>
                    <td className="text-slate-400 text-xs max-w-[160px] truncate">{c.address || '—'}</td>
                    <td>
                      <div className="flex gap-1.5">
                        <button onClick={() => setProfile(c)} className="btn btn-primary btn-sm"><i className="fas fa-eye" /> View</button>
                        {isAdmin && (
                          <>
                            <button onClick={() => { setEditing(c); setShowForm(true); }} className="btn btn-warning btn-sm"><i className="fas fa-edit" /></button>
                            <button onClick={() => setConfirm(c._id)} className="btn btn-danger btn-sm"><i className="fas fa-trash" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditing(null); }} title={editing ? 'Edit Customer' : 'Add Customer'}>
        <CustomerForm customer={editing} onSave={handleSave} onClose={() => { setShowForm(false); setEditing(null); }} />
      </Modal>

      <Modal isOpen={!!profile} onClose={() => setProfile(null)} title="Customer Profile" size="lg">
        {profile && <CustomerProfile customer={profile} onClose={() => setProfile(null)} onGoToTrans={goToTrans} isAdmin={isAdmin} />}
      </Modal>

      <ConfirmDialog
        isOpen={!!confirm}
        title="Delete Customer"
        message="This will permanently delete the customer and all their accounts with zero balance."
        confirmText="Delete"
        onConfirm={() => handleDelete(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}