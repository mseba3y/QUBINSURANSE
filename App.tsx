
import React, { useEffect, Suspense, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Login from './components/Login';
import { ToastProvider } from './components/ToastProvider';
import useAppStore from './store/useAppStore';
import { Loader2, Moon, Sun } from 'lucide-react';
import ErrorBoundary from './components/ErrorBoundary';
import FloatingAICopilot from './components/FloatingAICopilot';

const lazyRetry = (factory: () => Promise<any>) => {
  return React.lazy(async () => {
    try {
      const mod = await factory();
      return mod.default ? mod : { default: mod };
    } catch (err) {
      console.warn('Initial dynamic import failed, retrying...', err);
      try {
        await new Promise(r => setTimeout(r, 500));
        const retryMod = await factory();
        return retryMod.default ? retryMod : { default: retryMod };
      } catch (retryErr) {
        console.error('Dynamic import retry failed:', retryErr);
        throw retryErr;
      }
    }
  });
};

const AttendanceManager = lazyRetry(() => import('./components/AttendanceManager'));
const QubiAttendanceRegister = lazyRetry(() => import('./components/QubiAttendanceRegister'));
const AttendanceAnalyzer = lazyRetry(() => import('./components/AttendanceAnalyzer'));
const EmployeeList = lazyRetry(() => import('./components/EmployeeList'));
const AIReport = lazyRetry(() => import('./components/AIReport'));
const MonthlyShiftSchedule = lazyRetry(() => import('./components/MonthlyShiftSchedule'));
const SafeManagement = lazyRetry(() => import('./components/SafeManagement'));
const ExcessCustody = lazyRetry(() => import('./components/ExcessCustody'));
const DocumentArchive = lazyRetry(() => import('./components/DocumentArchive'));
const AuditLog = lazyRetry(() => import('./components/AuditLog'));
const SmartAuditor = lazyRetry(() => import('./components/SmartAuditor'));
const ExcelAnalysis = lazyRetry(() => import('./components/ExcelAnalysis'));
const WordAnalysis = lazyRetry(() => import('./components/WordAnalysis'));
const EmployeePerformance = lazyRetry(() => import('./components/EmployeePerformance'));
const CredentialForm = lazyRetry(() => import('./components/CredentialForm'));
const CasualLeaveForm = lazyRetry(() => import('./components/CasualLeaveForm'));
const AnnualLeaveForm = lazyRetry(() => import('./components/AnnualLeaveForm'));
const WorkResumptionForm = lazyRetry(() => import('./components/WorkResumptionForm'));
const PaymentVoucherForm = lazyRetry(() => import('./components/PaymentVoucherForm'));
const BillsDueForm = lazyRetry(() => import('./components/BillsDueForm'));
const OvertimeForm = lazyRetry(() => import('./components/OvertimeForm'));
const OvertimeHoursForm = lazyRetry(() => import('./components/OvertimeHoursForm'));
const MonthlyReportForm = lazyRetry(() => import('./components/MonthlyReportForm'));
const DailyClosingDemo = lazyRetry(() => import('./components/DailyClosingDemo'));
const DailyClosingForm = lazyRetry(() => import('./components/DailyClosingForm'));
const MoneyReceiptForm = lazyRetry(() => import('./components/MoneyReceiptForm'));
const BankDepositG4Form = lazyRetry(() => import('./components/BankDepositG4Form'));
const NotesForm = lazyRetry(() => import('./components/NotesForm'));
const CashForm = lazyRetry(() => import('./components/CashForm'));
const EmployeeClosingForm = lazyRetry(() => import('./components/EmployeeClosingForm'));
const EmployeeCashClosingForm = lazyRetry(() => import('./components/EmployeeCashClosingForm'));
const FinalDailyAmountForm = lazyRetry(() => import('./components/FinalDailyAmountForm'));
const DuplicateForm = lazyRetry(() => import('./components/DuplicateForm'));
const DailyFundForm = lazyRetry(() => import('./components/DailyFundForm'));
const UniversalAnalyzer = lazyRetry(() => import('./components/UniversalAnalyzer'));
const NewsCenter = lazyRetry(() => import('./components/NewsCenter'));
const SystemBaseline = lazyRetry(() => import('./components/SystemBaseline'));
const SmartEmailGenerator = lazyRetry(() => import('./components/SmartEmailGenerator'));
const SystemSettingsComponent = lazyRetry(() => import('./components/SystemSettings'));
const TeamHub = lazyRetry(() => import('./components/TeamHub'));
const ProfessionalDocEditor = lazyRetry(() => import('./components/ProfessionalDocEditor'));
const AgentCommandCenter = lazyRetry(() => import('./components/AgentCommandCenter'));
const EmployeeAppraisal = lazyRetry(() => import('./components/EmployeeAppraisal'));
const HRModule = lazyRetry(() => import('./components/HRModule'));
const CentralArchiveHub = lazyRetry(() => import('./components/CentralArchiveHub').then(m => ({ default: m.CentralArchiveHub })));
const FaceAttendance = lazyRetry(() => import('./components/FaceAttendance'));
const CancelledDocsForm = lazyRetry(() => import('./components/CancelledDocsForm'));
const MasaarDocsForm = lazyRetry(() => import('./components/MasaarDocsForm'));

const adjustColor = (color: string, amount: number) => {
    try {
        return '#' + color.replace(/^#/, '').replace(/../g, c => ('0'+Math.min(255, Math.max(0, parseInt(c, 16) + amount)).toString(16)).substr(-2));
    } catch {
        return color;
    }
}

const LoadingFallback = () => (
  <div className="flex flex-col items-center justify-center h-full w-full min-h-[400px] text-slate-400">
    <Loader2 size={48} className="animate-spin text-indigo-500 mb-4" />
    <p className="font-bold text-sm">جاري تحميل الوحدة...</p>
  </div>
);

const TabRenderer: React.FC = () => {
    const activeTab = useAppStore(state => state.activeTab);
    const lang = useAppStore(state => state.lang);
    const user = useAppStore(state => state.user);
    const allEmployees = useAppStore(state => state.allEmployees);
    const systemSettings = useAppStore(state => state.systemSettings);
    const records = useAppStore(state => state.records);
    const annualLeaves = useAppStore(state => state.annualLeaves);
    const dateRange = useAppStore(state => state.dateRange);
    const setDateRange = useAppStore(state => state.setDateRange);
    const initialFormData = useAppStore(state => state.initialFormData);

    if (!user) return null;

    const props = {
        lang, user, employees: allEmployees, systemSettings, records, 
        annualLeaves, dateRange, setDateRange,
        initialData: initialFormData,
        onUpdateRecord: useAppStore.getState().handleUpdateRecord,
        onDeleteRecord: useAppStore.getState().handleDeleteRecord,
        onAddEmployee: useAppStore.getState().handleAddEmployee,
        onEditEmployee: useAppStore.getState().handleEditEmployee,
        onRemoveEmployee: useAppStore.getState().handleRemoveEmployee,
        onSaveDocument: useAppStore.getState().handleSaveDocument,
        onClearRecords: useAppStore.getState().handleClearRecords,
        onClearEmployees: useAppStore.getState().handleClearEmployees,
        handleUpdateSettings: useAppStore.getState().handleUpdateSettings,
        setActiveTab: useAppStore.getState().setActiveTab
    };

    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'faceAttendance': return <FaceAttendance />;
      case 'teamHub': return <TeamHub />;
      case 'hrModule': return <HRModule {...props} />;
      case 'attendance': return <AttendanceManager {...props} />;
      case 'attendanceRegister': return <QubiAttendanceRegister {...props} />;
      case 'attendanceAnalyzer': return <AttendanceAnalyzer />;
      case 'employees': return <EmployeeList {...props} />;
      case 'monthlyShift': return <MonthlyShiftSchedule {...props} />;
      case 'safeManagement': return <SafeManagement {...props} />;
      case 'excessCustody': return <ExcessCustody {...props} />;
      case 'centralArchive': return <CentralArchiveHub />;
      case 'archive': return <DocumentArchive />;
      case 'systemSettings': return <SystemSettingsComponent settings={systemSettings} onUpdate={props.handleUpdateSettings} lang={lang} />;
      case 'systemBaseline': return <SystemBaseline {...props} />;
      case 'smartAuditor': return <SmartAuditor {...props} />;
      case 'auditLogs': return <AuditLog />;
      case 'insights': return <AIReport />;
      case 'agentConsole': return <AgentCommandCenter />;
      case 'cancelledDocs': return <CancelledDocsForm {...props} />;
      case 'masaarDocs': return <MasaarDocsForm {...props} />;
      case 'casualLeave': return <CasualLeaveForm {...props} />;
      case 'annualLeave': return <AnnualLeaveForm {...props} />;
      case 'workResumption': return <WorkResumptionForm {...props} />;
      case 'paymentVoucher': return <PaymentVoucherForm {...props} />;
      case 'billsDue': return <BillsDueForm {...props} />;
      case 'overtimeForm': return <OvertimeForm {...props} />;
      case 'overtimeHours': return <OvertimeHoursForm {...props} employees={allEmployees} lang={lang} systemSettings={systemSettings} user={user!} onSaveDocument={props.onSaveDocument} initialData={initialFormData} />;
      case 'monthlyReport': return <MonthlyReportForm {...props} employees={allEmployees} records={records} annualLeaves={annualLeaves} lang={lang} dateRange={dateRange} systemSettings={systemSettings} onSaveDocument={props.onSaveDocument} initialData={initialFormData} />;
      case 'dailyClosingDemo': return <DailyClosingDemo {...props} />;
      case 'dailyClosingForm': return <DailyClosingForm {...props} />;
      case 'moneyReceipt': return <MoneyReceiptForm {...props} />;
      case 'bankDepositG4': return <BankDepositG4Form {...props} />;
      case 'notesForm': return <NotesForm {...props} />;
      case 'cashForm': return <CashForm />;
      case 'employeeClosing': return <EmployeeClosingForm {...props} />;
      case 'employeeCashClosing': return <EmployeeCashClosingForm {...props} />;
      case 'finalDailyAmount': return <FinalDailyAmountForm {...props} />;
      case 'duplicateForm': return <DuplicateForm {...props} />;
      case 'dailyFund': return <DailyFundForm {...props} />;
      case 'universalAnalyzer': return <UniversalAnalyzer />;
      case 'newsCenter': return <NewsCenter />;
      case 'excelAnalysis': return <ExcelAnalysis {...props} />;
      case 'wordAnalysis': return <WordAnalysis />;
      case 'employeePerformance': return <EmployeePerformance lang={lang} systemSettings={systemSettings} user={user!} onNavigate={props.setActiveTab} />;
      case 'employeeAppraisal': return <EmployeeAppraisal employees={allEmployees} lang={lang} systemSettings={systemSettings} />;
      case 'credentialForm': return <CredentialForm />;
      case 'emailGenerator': return <SmartEmailGenerator />;
      case 'profDocEditor': return <ProfessionalDocEditor />;
      default: return <Dashboard />;
    }
};

const AppContent: React.FC = () => {
    const user = useAppStore(state => state.user);
    const loading = useAppStore(state => state.loading);
    const lang = useAppStore(state => state.lang);
    const setLang = useAppStore(state => state.setLang);
    const darkMode = useAppStore(state => state.darkMode);
    const toggleDarkMode = useAppStore(state => state.toggleDarkMode);
    const initAuthListener = useAppStore(state => state.initAuthListener);
    const initDataListeners = useAppStore(state => state.initDataListeners);
    const systemSettings = useAppStore(state => state.systemSettings);

    const isRTL = lang === 'ar';
    const listenersRef = useRef(false);

    useEffect(() => {
        const unsubAuth = initAuthListener();
        return () => unsubAuth();
    }, [initAuthListener]);

    useEffect(() => {
        if (!user?.uid || listenersRef.current) return;
        listenersRef.current = true;
        const unsubData = initDataListeners();
        return () => {
            unsubData();
            listenersRef.current = false;
        };
    }, [user?.uid, initDataListeners]);

    useEffect(() => {
        const root = document.documentElement;
        if (systemSettings.globalFontScale) root.style.setProperty('--app-font-scale', String(systemSettings.globalFontScale));
        if (systemSettings.fontFamily) root.style.setProperty('--app-font-family', systemSettings.fontFamily);
        if (systemSettings.primaryColor) {
            root.style.setProperty('--app-primary', systemSettings.primaryColor);
            root.style.setProperty('--app-primary-hover', adjustColor(systemSettings.primaryColor, -20));
        }
    }, [systemSettings]);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', Boolean(darkMode));
        document.body.classList.toggle('dark', Boolean(darkMode));
        document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
    }, [darkMode]);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white font-cairo">
                <Loader2 size={48} className="animate-spin text-indigo-500 mb-4" />
                <p className="font-bold text-sm text-slate-300">جاري تحميل نظام التأمين الموحد...</p>
            </div>
        );
    }
    if (!user) return <Login />;

    return (
        <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-cairo transition-colors duration-300" dir={isRTL ? 'rtl' : 'ltr'}>
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8 z-20 print:hidden shadow-sm">
                    <div className="flex items-center gap-4">
                        <button type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-black uppercase transition-all hover:bg-slate-200 dark:hover:bg-slate-700">{lang === 'ar' ? 'English' : 'العربية'}</button>
                        <button
                            type="button"
                            onClick={toggleDarkMode}
                            title={darkMode ? (isRTL ? 'التبديل إلى الوضع الفاتح' : 'Switch to Light Mode') : (isRTL ? 'التبديل إلى الوضع الداكن' : 'Switch to Dark Mode')}
                            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                            className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-amber-400 rounded-lg transition-all hover:scale-110 active:scale-95 shadow-sm"
                        >
                            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
                        </button>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex flex-col items-end">
                            <span className="text-xs font-black text-slate-800 dark:text-white uppercase">{user?.displayName}</span>
                            <span className={`text-[9px] font-bold uppercase tracking-tighter ${user.isOfflineMode ? 'text-amber-500' : 'text-emerald-500 animate-pulse'}`}>{user.isOfflineMode ? 'Preview Mode' : 'Cloud Active'}</span>
                        </div>
                    </div>
                </header>
                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
                    <Suspense fallback={<LoadingFallback />}>
                        <TabRenderer />
                    </Suspense>
                </main>
            </div>
            <FloatingAICopilot />
        </div>
    );
};

const App: React.FC = () => (
    <ErrorBoundary><ToastProvider><AppContent /></ToastProvider></ErrorBoundary>
);

export default App;
