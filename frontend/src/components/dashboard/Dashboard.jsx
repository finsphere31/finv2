import { useState, useEffect } from 'react';
import api, { fmt, dateDisp, getErrorMsg } from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { PageLoader, StatCard } from '../shared';

const TYPE_COLORS = {
  deposit:'badge-green', withdraw:'badge-red', disburse:'badge-amber',
  repay_princ:'badge-blue', adjustment:'badge-slate', agent_handover:'badge-green',
  income:'badge-green', expense:'badge-red'
};
const TYPE_LABELS = {
  deposit:'Deposit', withdraw:'Withdraw', disburse:'Disburse',
  repay_princ:'Repayment', adjustment:'Adjustment', agent_handover:'Handover',
  income:'Income', expense:'Expense'
};

export default function Dashboard({ onNavigate }) {
  const [stats,  setStats]  = useState(null);
  const [trans,  setTrans]  = useState([]);
  const [loading,setLoading]= useState(true);
  const { user, isAdmin }   = useAuth();
  const toast = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      setLoading(true);
      const [sr, tr] = await Promise.all([
        api.get('/reports/dashboard'),
        api.get('/transactions?limit=8')
      ]);
      setStats(sr.data);
      setTrans(tr.data);
    } catch (e) { toast.error(getErrorMsg(e)); }
    finally { setLoading(false); }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  if (loading) return <PageLoader />;

  const net = (stats?.totalIncome || 0) - (stats?.totalExpense || 0);
  const isIncoming = t => ['deposit','repay_princ','income','agent_handover'].includes(t);

  const quickActions = [
    { label:'New Transaction', icon:'fa-exchange-alt', color:'blue',  page:'transactions' },
    { label:'Add Customer',    icon:'fa-user-plus',    color:'green', page:'customers' },
    { label:'Reports',         icon:'fa-chart-bar',    color:'purple',page:'reports' },
    { label:'Agents',          icon:'fa-user-tie',     color:'amber', page:'agents', adminOnly:true },
    { label:'Settings',        icon:'fa-cog',          color:'slate', page:'settings' },
  ].filter(a => !a.adminOnly || isAdmin);

  const iconBg = { blue:'bg-blue-50 text-blue-600', green:'bg-emerald-50 text-emerald-600',
    purple:'bg-purple-50 text-purple-600', amber:'bg-amber-50 text-amber-600', slate:'bg-slate-100 text-slate-600' };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{greeting}, {user?.username} 👋</h1>
          <p className="text-sm text-slate-400 mt-0.5">{user?.companyName} &nbsp;·&nbsp; {new Date().toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</p>
        </div>
        <button onClick={load} className="btn btn-ghost btn-sm text-slate-400 hover:text-slate-700">
          <i className="fas fa-sync-alt" />
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Cash In Hand"    value={fmt.format(stats?.cashBalance||0)}  icon="fa-wallet"            color="blue"   />
        <StatCard label="Total Receipts"  value={fmt.format(stats?.totalReceipts||0)} icon="fa-arrow-down-long"  color="green"  />
        <StatCard label="Total Income"    value={fmt.format(stats?.totalIncome||0)}   icon="fa-chart-line"       color="purple" sub={isAdmin?`Expense: ${fmt.format(stats?.totalExpense||0)}`:null} />
        <StatCard label="Transactions"    value={(stats?.totalCount||0).toLocaleString()} icon="fa-list-check"  color="amber"  />
      </div>

      {/* Net P&L strip (admin only) */}
      {isAdmin && (
        <div className={`flex items-center justify-between rounded-2xl px-5 py-4 border-2 ${net>=0?'bg-emerald-50 border-emerald-200':'bg-red-50 border-red-200'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${net>=0?'bg-emerald-100':'bg-red-100'}`}>
              <i className={`fas ${net>=0?'fa-trophy':'fa-arrow-trend-down'} text-sm ${net>=0?'text-emerald-600':'text-red-500'}`} />
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm">Net {net>=0?'Profit':'Loss'}</div>
              <div className="text-xs text-slate-400">Overall P&amp;L position</div>
            </div>
          </div>
          <div className={`text-2xl font-bold font-mono ${net>=0?'text-emerald-700':'text-red-600'}`}>{fmt.format(Math.abs(net))}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent transactions */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-bold text-slate-800">Recent Transactions</h3>
            <button onClick={()=>onNavigate('transactions')} className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1">
              View All <i className="fas fa-arrow-right" />
            </button>
          </div>
          {trans.length===0
            ? <div className="py-12 text-center text-slate-400 text-sm">No transactions yet</div>
            : <div className="divide-y divide-slate-50">
                {trans.map(t => {
                  const acc  = t.accId;
                  const name = acc?.custId?.name || acc?.name || '—';
                  const accNo= acc?.accNo||'';
                  const inc  = isIncoming(t.type);
                  return (
                    <div key={t._id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${inc?'bg-emerald-50':'bg-red-50'}`}>
                        <i className={`fas ${inc?'fa-arrow-down':'fa-arrow-up'} text-xs ${inc?'text-emerald-500':'text-red-400'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-slate-700 truncate">{name}{accNo&&<span className="ml-1 text-slate-400 font-normal font-mono text-xs">({accNo})</span>}</div>
                        <div className="text-xs text-slate-400">{dateDisp(t.date)}{t.desc&&` · ${t.desc}`}</div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={`badge ${TYPE_COLORS[t.type]||'badge-slate'} hidden sm:inline-flex`}>{TYPE_LABELS[t.type]||t.type}</span>
                        <span className={`font-bold font-mono text-sm ${inc?'text-emerald-600':'text-red-500'}`}>{fmt.format(t.amt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
          }
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <h3 className="font-bold text-slate-800 mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {quickActions.map(a => (
                <button key={a.page} onClick={()=>onNavigate(a.page)}
                  className="flex flex-col items-center gap-2 p-3.5 rounded-xl border border-slate-100 hover:border-blue-200 hover:shadow-sm transition-all group">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform ${iconBg[a.color]}`}>
                    <i className={`fas ${a.icon} text-sm`} />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 text-center leading-tight">{a.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Info card */}
          <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-5 text-white shadow-lg shadow-blue-600/20">
            <div className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center mb-3">
              <i className="fas fa-lightbulb text-sm" />
            </div>
            <div className="font-bold text-sm mb-1">Pro Tip</div>
            <p className="text-xs text-blue-100 leading-relaxed">Use <strong>Adjustment Entry</strong> to move balance between any two accounts — great for opening balance corrections or internal transfers.</p>
            {isAdmin && (
              <button onClick={()=>onNavigate('adjustment')} className="mt-3 text-xs font-semibold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 w-fit">
                Open Adjustment <i className="fas fa-arrow-right" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
