import { useState, useEffect, useCallback, useRef } from 'react';
import api, { fmt, dateDisp, dateNow, getErrorMsg } from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal, PageHeader, PageLoader, EmptyState, SearchInput } from '../shared';

const TYPE_COLORS = { deposit:'badge-green', withdraw:'badge-red', disburse:'badge-amber', repay_princ:'badge-blue', adjustment:'badge-slate', agent_handover:'badge-green', income:'badge-green', expense:'badge-red' };
const TYPE_LABELS = { deposit:'Deposit', withdraw:'Withdraw', disburse:'Disburse', repay_princ:'Repayment', adjustment:'Adjustment', agent_handover:'Handover', income:'Income', expense:'Expense' };
const isIncoming  = t => ['deposit','repay_princ','income','agent_handover'].includes(t);

/* ── Edit Transaction Modal ─────────────────────────────────────────────────── */
function EditTransModal({ trans, onSave, onDelete, onClose }) {
  const [form,  setForm]  = useState({ date:trans.date, type:trans.type, amt:trans.amt, desc:trans.desc||'' });
  const [saving,setSaving]= useState(false);
  const toast = useToast();

  const TYPES = trans.type==='adjustment'
    ? [{v:'adjustment',l:'Adjustment'}]
    : trans.type==='agent_handover'
    ? [{v:'agent_handover',l:'Agent Handover'}]
    : [{v:'deposit',l:'Deposit/Receipt'},{v:'withdraw',l:'Withdraw/Payment'},{v:'disburse',l:'Disburse'},{v:'repay_princ',l:'Repayment'}];

  const update = async e => {
    e.preventDefault(); setSaving(true);
    try { await api.put(`/transactions/${trans._id}`,form); toast.success('Transaction updated'); onSave(); }
    catch (err) { toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };
  const del = async () => {
    if (!window.confirm('Delete this transaction? Balances will be reversed.')) return;
    setSaving(true);
    try { await api.delete(`/transactions/${trans._id}`); toast.success('Deleted and balances reversed'); onDelete(); }
    catch (err) { toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };

  const name = trans.accId?.custId?.name || trans.accId?.name || '—';
  const f=(k,v)=>setForm(p=>({...p,[k]:v}));

  return (
    <form onSubmit={update} className="modal-body space-y-4">
      <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl">
        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0"><i className="fas fa-receipt text-blue-600 text-sm"/></div>
        <div>
          <div className="font-bold text-blue-800 text-sm">{name}</div>
          {trans.accId?.accNo && <div className="text-xs text-blue-500 font-mono">{trans.accId.accNo}</div>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Date</label>
          <input type="date" className="input" value={form.date} onChange={e=>f('date',e.target.value)} required/></div>
        <div><label className="label">Type</label>
          <select className="select" value={form.type} onChange={e=>f('type',e.target.value)}>
            {TYPES.map(t=><option key={t.v} value={t.v}>{t.l}</option>)}
          </select></div>
        <div><label className="label">Amount (₹)</label>
          <input type="number" step="0.01" className="input" value={form.amt} onChange={e=>f('amt',e.target.value)} required/></div>
        <div><label className="label">Description</label>
          <input className="input" value={form.desc} onChange={e=>f('desc',e.target.value)} placeholder="Narration"/></div>
      </div>
      <div className="modal-footer px-0 pb-0">
        <button type="button" onClick={del} disabled={saving} className="btn btn-danger mr-auto"><i className="fas fa-trash"/> Delete</button>
        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving&&<span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>}Update
        </button>
      </div>
    </form>
  );
}

/* ── Main TransactionsPage ──────────────────────────────────────────────────── */
export default function TransactionsPage({ preSelectAccId }) {
  const [selAcc,    setSelAcc]    = useState(null);
  const [searchQ,   setSearchQ]   = useState('');
  const [results,   setResults]   = useState([]);
  const [showRes,   setShowRes]   = useState(false);
  const [cashAccs,  setCashAccs]  = useState([]);
  const [txTypes,   setTxTypes]   = useState([]);
  const [form,      setForm]      = useState({ type:'', date:dateNow(), secAccId:'', amt:'', desc:'' });
  const [history,   setHistory]   = useState([]);
  const [histLoad,  setHistLoad]  = useState(true);
  const [saving,    setSaving]    = useState(false);
  const [editTrans, setEditTrans] = useState(null);
  const [fFrom,     setFFrom]     = useState('');
  const [fTo,       setFTo]       = useState('');
  const [fText,     setFText]     = useState('');
  const searchRef = useRef(null);

  // FIX: Keep a ref that always holds the latest cashAccs value so selectAccount
  // can read it synchronously without relying on a stale closure.
  const cashAccsRef = useRef([]);

  const { isAdmin, user, isAgent, assignedAccounts } = useAuth();
  const toast = useToast();

  /* load cash/bank accounts */
  useEffect(() => {
    const loadCashAccounts = async () => {
      try {
        const r = await api.get('/accounts?category=ledger');

        let liq = r.data.filter(
          a => a.type === 'cash' || a.type === 'bank'
        );

        // Agent safe filtering
        if (user?.role === 'agent') {
          liq = liq.filter(a => a.status !== 'inactive');
        }

        setCashAccs(liq);
        cashAccsRef.current = liq; // FIX: keep ref in sync immediately after load

        // Ensure dropdown always has value
        setForm(prev => ({
          ...prev,
          secAccId:
            prev.secAccId ||
            liq[0]?._id ||
            ''
        }));
      } catch (err) {
        console.error('Failed to load mode/accounts', err);
        setCashAccs([]);
        cashAccsRef.current = [];
      }
    };

    loadCashAccounts();
  }, [user]);

  // FIX: Keep cashAccsRef in sync on every render so it never lags behind state.
  useEffect(() => {
    cashAccsRef.current = cashAccs;
  }, [cashAccs]);

  // FIX: When cashAccs loads (or changes) and an account is already selected
  // but secAccId is not yet populated (race condition / preSelectAccId path),
  // fill in the first available account so the dropdown is never blank.
  useEffect(() => {
    if (cashAccs.length > 0) {
      setForm(prev => ({
        ...prev,
        secAccId: prev.secAccId || cashAccs[0]._id,
      }));
    }
  }, [cashAccs]);

  /* pre-select account from customer profile */
  useEffect(()=>{
    if (preSelectAccId) api.get(`/accounts/${preSelectAccId}`).then(r=>selectAccount(r.data)).catch(()=>{});
  },[preSelectAccId]);

  /* fetch history */
  const loadHistory = useCallback(async()=>{
    try {
      setHistLoad(true);
      const p = new URLSearchParams({ limit:'80' });
      if (fFrom) p.append('from',fFrom);
      if (fTo)   p.append('to',fTo);
      const r = await api.get(`/transactions?${p}`);
      setHistory(r.data);
    } catch(err){ toast.error(getErrorMsg(err)); }
    finally { setHistLoad(false); }
  },[fFrom,fTo]);

  useEffect(()=>{ loadHistory(); },[loadHistory]);

  /* account search */
  useEffect(()=>{
    if (searchQ.length<2){ setResults([]); setShowRes(false); return; }
    const t = setTimeout(async()=>{
      try {
        const r = await api.get('/accounts?status=active');
        const q = searchQ.toLowerCase();
        setResults(r.data.filter(a=>(a.accNo&&a.accNo.toLowerCase().includes(q))||a.name.toLowerCase().includes(q)||(a.custId?.name&&a.custId.name.toLowerCase().includes(q))).slice(0,8));
        setShowRes(true);
      } catch{}
    },300);
    return()=>clearTimeout(t);
  },[searchQ]);

  /* click outside */
  useEffect(()=>{
    const h=e=>{ if(searchRef.current&&!searchRef.current.contains(e.target)){ setShowRes(false); } };
    document.addEventListener('mousedown',h); return()=>document.removeEventListener('mousedown',h);
  },[]);

  const selectAccount = acc => {
    setSelAcc(acc); setShowRes(false); setSearchQ('');
    const tLower = (acc.type||'').toLowerCase();
    let types = [];
    if (user?.role==='agent') {
      types = [{v:'deposit',l:'Collection'}];
      if (tLower.includes('loan')) types.push({v:'repay_princ',l:'Repayment'});
    } else {
      if (tLower.includes('loan')||(acc.group||'').toLowerCase().includes('loan')) {
        types = [{v:'disburse',l:'Disburse Loan'},{v:'repay_princ',l:'Repayment'}];
      } else {
        types = [{v:'deposit',l:'Deposit / Receipt'},{v:'withdraw',l:'Withdraw / Payment'}];
      }
    }
    setTxTypes(types);

    // FIX: Read from the ref so we always get the latest loaded list regardless
    // of whether the cashAccs state update has flushed yet. This prevents the
    // Mode / Account dropdown from being blank when an agent selects an account
    // shortly after the component mounts (race condition between the ledger
    // accounts fetch and the account-selection click).
    const latestCashAccs = cashAccsRef.current;

    setForm(f => ({
      ...f,
      type: types[0]?.v || '',
      date: dateNow(),
      secAccId: f.secAccId || latestCashAccs[0]?._id || '',
    }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!selAcc||!form.secAccId) return;
    setSaving(true);
    try {
      await api.post('/transactions',{date:form.date,accId:selAcc._id,secAccId:form.secAccId,type:form.type,amt:form.amt,desc:form.desc});
      toast.success('Transaction saved');
      const r = await api.get(`/accounts/${selAcc._id}`);
      setSelAcc(r.data);
      setForm(f=>({...f,amt:'',desc:''}));
      loadHistory();
    } catch(err){ toast.error(getErrorMsg(err)); }
    finally { setSaving(false); }
  };

  const cancel = () => { setSelAcc(null); setForm(f=>({...f,amt:'',desc:''})); setSearchQ(''); };
  const filt   = history.filter(t=>{
    if (!fText) return true;
    const q=fText.toLowerCase(), a=t.accId;
    return (a?.name||'').toLowerCase().includes(q)||(a?.accNo||'').toLowerCase().includes(q)||(a?.custId?.name||'').toLowerCase().includes(q)||(t.desc||'').toLowerCase().includes(q);
  });

  return (
    <div>
      <PageHeader title="Transactions" subtitle="Record deposits, withdrawals, disbursals and repayments"/>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Entry form */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="card-title">New Transaction</div>

            {!selAcc ? (
              <div className="relative" ref={searchRef}>
                <label className="label">Search Account / Customer</label>
                <div className="relative">
                  <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"/>
                  <input className="input pl-8" placeholder="Type account no, name…" value={searchQ} onChange={e=>setSearchQ(e.target.value)} onFocus={()=>results.length&&setShowRes(true)}/>
                </div>
                {showRes&&results.length>0&&(
                  <div className="absolute top-full left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-2xl z-40 mt-1 overflow-hidden max-h-64 overflow-y-auto">
                    {results.map(acc=>(
                      <button key={acc._id} onClick={()=>selectAccount(acc)} className="w-full text-left px-4 py-3 hover:bg-blue-50 border-b border-slate-50 last:border-0 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 text-sm">{acc.custId?.name||acc.name}</span>
                            {acc.accNo&&<span className="ml-2 text-xs text-slate-400 font-mono">{acc.accNo}</span>}
                          </div>
                          <span className={`text-sm font-bold font-mono flex-shrink-0 ml-3 ${acc.balance<0?'text-red-500':'text-emerald-600'}`}>{fmt.format(acc.balance)}</span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{acc.type} &nbsp;·&nbsp; {dateDisp(acc.opDate)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Account info */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 mb-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-blue-900">{selAcc.custId?.name||selAcc.name}</div>
                      <div className="text-xs text-blue-600 mt-0.5 font-mono">{selAcc.accNo} &nbsp;·&nbsp; Opened {dateDisp(selAcc.opDate)}</div>
                    </div>
                    <button onClick={cancel} className="text-blue-400 hover:text-blue-600 text-xs flex items-center gap-1 transition-colors">
                      <i className="fas fa-times"/> Cancel
                    </button>
                  </div>
                  <div className="mt-3 pt-3 border-t border-blue-100 flex items-center justify-between">
                    <span className="text-xs text-blue-600 font-medium">Current Balance</span>
                    <span className={`font-bold font-mono ${selAcc.balance<0?'text-red-600':'text-emerald-700'}`}>{fmt.format(selAcc.balance)}</span>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="label">Type</label>
                      <select className="select" value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))} required>
                        {txTypes.map(t=><option key={t.v} value={t.v}>{t.l}</option>)}
                      </select></div>
                    <div><label className="label">Date</label>
                      <input type="date" className="input" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} required/></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="label">Mode / Account</label>
                      <select className="select" value={form.secAccId} onChange={e=>setForm(f=>({...f,secAccId:e.target.value}))} required>
                        {cashAccs.length > 0
                          ? cashAccs.map(a=><option key={a._id} value={a._id}>{a.name}{isAdmin?` (${fmt.format(a.balance)})`:''}</option>)
                          : <option value="" disabled>No accounts available</option>
                        }
                      </select></div>
                    <div><label className="label">Amount (₹) *</label>
                      <input type="number" step="0.01" min="0.01" className="input" value={form.amt} onChange={e=>setForm(f=>({...f,amt:e.target.value}))} placeholder="0.00" required/></div>
                  </div>
                  <div><label className="label">Narration</label>
                    <input className="input" value={form.desc} onChange={e=>setForm(f=>({...f,desc:e.target.value}))} placeholder="Optional description"/></div>
                  <button type="submit" disabled={saving||!form.secAccId} className="btn btn-primary w-full">
                    {saving?<span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>:<i className="fas fa-check"/>}
                    Save Transaction
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        {/* History */}
        <div className="lg:col-span-3">
          <div className="card">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <div className="font-bold text-slate-800">Transaction History</div>
              <div className="flex flex-wrap gap-2">
                <input type="date" className="input text-xs py-1.5 w-32" value={fFrom} onChange={e=>setFFrom(e.target.value)} title="From date"/>
                <input type="date" className="input text-xs py-1.5 w-32" value={fTo}   onChange={e=>setFTo(e.target.value)}   title="To date"/>
                <SearchInput value={fText} onChange={setFText} placeholder="Filter…" className="w-36"/>
                {(fFrom||fTo||fText)&&<button onClick={()=>{setFFrom('');setFTo('');setFText('');}} className="btn btn-secondary btn-sm"><i className="fas fa-times"/></button>}
              </div>
            </div>

            {histLoad
              ? <PageLoader/>
              : filt.length===0
                ? <EmptyState icon="fa-receipt" title="No transactions" message="Transactions will appear here"/>
                : <div className="space-y-0.5">
                    {filt.map(t=>{
                      const acc  = t.accId;
                      const name = acc?.custId?.name||acc?.name||'—';
                      const accNo= acc?.accNo||'';
                      const inc  = isIncoming(t.type);
                      return (
                        <div key={t._id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors group">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${inc?'bg-emerald-50':'bg-red-50'}`}>
                            <i className={`fas ${inc?'fa-arrow-down':'fa-arrow-up'} text-xs ${inc?'text-emerald-500':'text-red-400'}`}/>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-slate-700 truncate">
                              {name}{accNo&&<span className="ml-1 text-xs text-slate-400 font-mono font-normal">({accNo})</span>}
                            </div>
                            <div className="text-xs text-slate-400">{dateDisp(t.date)}{t.desc&&` · ${t.desc}`}</div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className={`badge ${TYPE_COLORS[t.type]||'badge-slate'} hidden sm:inline-flex`}>{TYPE_LABELS[t.type]||t.type}</span>
                            <span className={`text-sm font-bold font-mono ${inc?'text-emerald-600':'text-red-500'}`}>{fmt.format(t.amt)}</span>
                            {isAdmin&&(
                              <button onClick={()=>setEditTrans(t)} className="btn btn-warning btn-sm opacity-0 group-hover:opacity-100 transition-opacity">
                                <i className="fas fa-edit"/>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
            }
          </div>
        </div>
      </div>

      {editTrans&&(
        <Modal isOpen={!!editTrans} onClose={()=>setEditTrans(null)} title="Edit Transaction">
          <EditTransModal trans={editTrans} onSave={()=>{setEditTrans(null);loadHistory();}} onDelete={()=>{setEditTrans(null);loadHistory();}} onClose={()=>setEditTrans(null)}/>
        </Modal>
      )}
    </div>
  );
}
