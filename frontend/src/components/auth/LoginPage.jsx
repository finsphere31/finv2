import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import api, { getErrorMsg, PLAN_COLORS, PLAN_LABELS } from '../../utils/api';

export default function LoginPage() {
  const [mode,    setMode]    = useState('company');
  const [companies,setCompanies] = useState([]);
  const [compId,  setCompId]  = useState('');
  const [username,setUsername]= useState('');
  const [password,setPassword]= useState('');
  const [showPw,  setShowPw]  = useState(false);
  const [loading, setLoading] = useState(false);
  const [compLoading, setCompLoading] = useState(true);
  const { login } = useAuth();
  const toast     = useToast();

  useEffect(() => {
    api.get('/auth/companies')
      .then(r => setCompanies(r.data))
      .catch(() => {})
      .finally(() => setCompLoading(false));
  }, []);

  const selectedComp = companies.find(c => c._id === compId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'superadmin') {
        const r = await api.post('/auth/superadmin/login', { username, password });
        login(r.data.token, { role:'superadmin', username:r.data.username, companyName:'Super Admin Panel' });
        toast.success('Welcome, Super Admin!');
      } else {
        if (!compId) { toast.error('Please select a company'); return; }
        const r = await api.post('/auth/login', { companyId: compId, username, password });
        login(r.data.token, r.data);
        toast.success(`Welcome back, ${r.data.username}!`);
      }
    } catch (err) {
      const msg = getErrorMsg(err);
      toast.error(msg);
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative blobs */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-400/5 rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />

      <div className="w-full max-w-md relative z-10">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-2xl shadow-blue-600/40">
            <i className="fas fa-chart-line text-white text-2xl" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">FinSphere</h1>
          <p className="text-slate-400 text-sm mt-1">Multi-Tenant Finance Management</p>
        </div>

        {/* Mode tabs */}
        <div className="flex bg-white/[0.06] rounded-xl p-1 mb-5 border border-white/10">
          {[['company','Company / Agent'],['superadmin','Super Admin']].map(([m,l]) => (
            <button key={m} onClick={() => { setMode(m); setUsername(''); setPassword(''); }}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${mode===m ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}>{l}</button>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white/[0.07] backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
          <form onSubmit={handleSubmit} className="p-6 space-y-4">

            {/* Company selector */}
            {mode === 'company' && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Select Company <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  {compLoading
                    ? <div className="input bg-white/5 border-white/20 text-slate-400 flex items-center gap-2"><span className="w-4 h-4 border-2 border-slate-400 border-t-white/50 rounded-full animate-spin" /> Loading companies...</div>
                    : (
                      <select
                        className="w-full px-3 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20 appearance-none"
                        value={compId}
                        onChange={e => setCompId(e.target.value)}
                        required
                      >
                        <option value="" className="bg-slate-800">— Select a company —</option>
                        {companies.map(c => (
                          <option key={c._id} value={c._id} className="bg-slate-800">{c.name}{c.city ? ` · ${c.city}` : ''}</option>
                        ))}
                      </select>
                    )
                  }
                  {!compLoading && <i className="fas fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />}
                </div>

                {/* Selected company info card */}
                {selectedComp && (
                  <div className="mt-2 px-3 py-2.5 bg-white/[0.06] border border-white/10 rounded-xl flex items-center gap-3">
                    {selectedComp.logo
                      ? <img src={selectedComp.logo} alt="" className="w-8 h-8 rounded-lg object-contain bg-white/10 flex-shrink-0" />
                      : <div className="w-8 h-8 bg-blue-600/20 rounded-lg flex items-center justify-center flex-shrink-0"><i className="fas fa-building text-blue-400 text-xs" /></div>
                    }
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{selectedComp.name}</div>
                      {selectedComp.city && <div className="text-xs text-slate-400">{selectedComp.city}</div>}
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${PLAN_COLORS[selectedComp.plan] || 'bg-slate-100 text-slate-600'}`}>
                        {PLAN_LABELS[selectedComp.plan] || selectedComp.plan}
                      </span>
                      {selectedComp.daysRemaining !== undefined && (
                        <span className={`text-[10px] font-semibold ${selectedComp.daysRemaining === 0 ? 'text-red-400' : selectedComp.daysRemaining <= 7 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {selectedComp.daysRemaining === 0 ? 'Expired' : `${selectedComp.daysRemaining}d left`}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Username */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Username</label>
              <input
                className="w-full px-3 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20 transition-all"
                placeholder={mode === 'superadmin' ? 'Super admin username' : 'Admin or agent username'}
                value={username} onChange={e => setUsername(e.target.value)} required autoComplete="off"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  className="w-full px-3 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20 transition-all pr-10"
                  placeholder="Enter password"
                  value={password} onChange={e => setPassword(e.target.value)} required
                />
                <button type="button" onClick={() => setShowPw(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors">
                  <i className={`fas ${showPw ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-blue-600/30 disabled:opacity-60 mt-1">
              {loading
                ? <span className="flex items-center justify-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Signing in...</span>
                : <span className="flex items-center justify-center gap-2"><i className="fas fa-sign-in-alt" />Sign In</span>
              }
            </button>
          </form>

          {/* Footer hint */}
          {mode === 'company' && (
            <div className="px-6 pb-5 text-center">
              <p className="text-xs text-slate-500">Login as company admin or as an agent using credentials provided by your admin.</p>
            </div>
          )}
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          FinSphere &copy; {new Date().getFullYear()} — Secure & Multi-Tenant
        </p>
      </div>
    </div>
  );
}
