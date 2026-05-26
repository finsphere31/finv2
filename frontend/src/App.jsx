import { useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import LoginPage        from './components/auth/LoginPage';
import SuperAdminPage   from './components/dashboard/SuperAdminPage';
import AppLayout        from './components/shared/AppLayout';
import Dashboard        from './components/dashboard/Dashboard';
import CustomersPage    from './components/customers/CustomersPage';
import TransactionsPage from './components/transactions/TransactionsPage';
import AdjustmentPage   from './components/transactions/AdjustmentPage';
import ReportsPage      from './components/reports/ReportsPage';
import AgentsPage       from './components/agents/AgentsPage';
import MasterPage       from './components/master/MasterPage';
import GroupsPage       from './components/master/GroupsPage';
import AccountTypesPage from './components/master/AccountTypesPage';
import SettingsPage     from './components/settings/SettingsPage';
import { PageLoader }   from './components/shared';

export default function App() {
  const [page,      setPage]      = useState('dashboard');
  const [transProps,setTransProps]= useState({});
  const { user, loading } = useAuth();

  if (loading) return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-600/40">
          <i className="fas fa-chart-line text-white text-2xl"/>
        </div>
        <PageLoader/>
      </div>
    </div>
  );

  

  if (!user)                    return <LoginPage/>;
  if (user.role==='superadmin') return <SuperAdminPage/>;

  const navigate = (p, props={}) => {
    setPage(p);
    setTransProps(p==='transactions' && props.preSelectAccId ? props : {});
  };

  const render = () => {
    switch (page) {
      case 'dashboard':     return <Dashboard onNavigate={navigate}/>;
      case 'customers':     return <CustomersPage onNavigate={navigate}/>;
      case 'transactions':  return <TransactionsPage {...transProps}/>;
      case 'adjustment':    return <AdjustmentPage/>;
      case 'reports':       return <ReportsPage/>;
      case 'agents':        return <AgentsPage/>;
      case 'master':        return <MasterPage/>;
      case 'groups':        return <GroupsPage/>;
      case 'account-types': return <AccountTypesPage/>;
      case 'settings':      return <SettingsPage/>;
      default:              return <Dashboard onNavigate={navigate}/>;
    }
  };

  return (
    <AppLayout activePage={page} onNavigate={navigate}>
      {render()}
    </AppLayout>
  );
}
