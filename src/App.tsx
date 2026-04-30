import { useState, useMemo } from 'react';
import {
  ClipboardList,
  ShieldAlert,
  CalendarDays,
  AlertTriangle,
  Settings,
  Play,
  Trash2,
  Package,
  Download,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { generateSchedule } from '@/lib/scheduler';
import { exportScheduleToExcel } from '@/lib/persistence';
import { ToastContainer } from '@/components/ToastContainer';
import { OrderFormDialog } from '@/components/OrderFormDialog';
import { IncidentFormDialog } from '@/components/IncidentFormDialog';
import { DecisionDialog } from '@/components/DecisionDialog';
import { SettingsPanel } from '@/components/SettingsPanel';
import { OrdersView } from '@/components/OrdersView';
import { IncidentsView } from '@/components/IncidentsView';
import { ScheduleView } from '@/components/ScheduleView';
import { WarningsView } from '@/components/WarningsView';
import type { SchedulerConfig, CapacityConfig } from '@/types';
// date-fns used in child components

const TABS = [
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'incidents', label: 'Incidents', icon: ShieldAlert },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'warnings', label: 'Warnings', icon: AlertTriangle },
];

function App() {
  const {
    orders,
    incidents,
    schedule,
    settings,
    activeTab,
    setActiveTab,
    setSchedule,
    isOrderFormOpen,
    isIncidentFormOpen,
    isDecisionDialogOpen,
    isSettingsOpen,
    openSettings,
    editingOrderId,
    addToast,
    loadExampleData,
    clearAllData,
  } = useAppStore();

  const [isGenerating, setIsGenerating] = useState(false);

  // Get stats for sidebar
  const stats = useMemo(() => {
    const pending = orders.filter(o => o.status === 'pending').length;
    const inProgress = orders.filter(o => o.status === 'in_progress').length;
    const completed = orders.filter(o => o.status === 'completed').length;
    const activeIncidents = incidents.filter(i => !i.is_resolved).length;
    const warningCount = schedule?.summary.flagged_orders.length ?? 0;
    const totalMeters = orders.reduce((s, o) => s + o.required_meters, 0);
    return { pending, inProgress, completed, activeIncidents, warningCount, totalMeters };
  }, [orders, incidents, schedule]);

  const handleGenerateSchedule = () => {
    if (orders.filter(o => o.status === 'pending' || o.status === 'in_progress').length === 0) {
      addToast({ type: 'warning', message: 'No active orders to schedule' });
      return;
    }

    setIsGenerating(true);

    try {
      const capacity: CapacityConfig = {
        aggregate_daily_capacity: 3600,
        overtime_capacity: 800,
        overtime_min_capacity: 400,
        working_days_per_week: 6,
        regular_hours_per_day: 8,
        overtime_hours_per_day: 4,
      };

      const config: SchedulerConfig = {
        capacity,
        weather_condition: settings.weather_condition,
        use_weather_api: false,
        weather_api_key: settings.weather_api_key,
        weather_api_endpoint: '',
        production_location: settings.production_location,
        allow_overtime: settings.allow_overtime,
        allow_kompor: settings.allow_kompor,
        overtime_penalty_weight: 0.1,
        kompor_penalty_weight: 0.2,
        deadline_weight: 1.0,
        urgent_weight: 2.0,
        color_mix_weight: 0.3,
        num_colors_weight: 0.5,
        size_weight: 0.1,
        blocking_weight: 0.4,
        darkness_weight: 0.3,
        darkness_threshold: 2.5,
        max_scheduling_horizon: 21,
        use_cpsat_solver: false,
        solver_time_limit: 30,
        testing_mode: settings.testing_mode,
        auto_persist: true,
      };

      const newSchedule = generateSchedule(orders, incidents, config);
      setSchedule(newSchedule);

      const totalScheduled = newSchedule.days.reduce(
        (s, d) => s + d.work_items.reduce((s2, w) => s2 + w.meters_assigned, 0),
        0
      );

      addToast({
        type: 'success',
        message: `Schedule generated: ${totalScheduled.toLocaleString()}m across ${newSchedule.days.length} days`,
      });

      if (newSchedule.summary.flagged_orders.length > 0) {
        addToast({
          type: 'warning',
          message: `${newSchedule.summary.flagged_orders.length} orders flagged for review`,
        });
      }

      setActiveTab('schedule');
    } catch (err) {
      addToast({
        type: 'error',
        message: `Schedule generation failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportSchedule = () => {
    if (!schedule) return;
    const orderMap = new Map(orders.map(o => [o.order_id, o]));
    exportScheduleToExcel(schedule, orderMap);
    addToast({ type: 'success', message: 'Schedule exported to Excel' });
  };

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-[#EAECEF]">
      <div className="flex h-screen overflow-hidden">
        {/* Sidebar */}
        <aside className="w-60 bg-[#0A0B0D] border-r border-[#2C2E33] flex flex-col shrink-0">
          {/* Logo */}
          <div className="px-4 py-4 border-b border-[#2C2E33]">
            <h1 className="text-sm font-bold tracking-wider text-[#EAECEF]">BATIK SCHEDULER</h1>
            <p className="text-[10px] text-[#5A5F68] mt-0.5">v2.0 Heuristic Engine</p>
          </div>

          {/* Generate Button */}
          <div className="px-3 py-3 border-b border-[#2C2E33]">
            <button
              onClick={handleGenerateSchedule}
              disabled={isGenerating}
              className={`w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-all ${
                isGenerating
                  ? 'bg-[#1F2125] text-[#5A5F68] cursor-not-allowed'
                  : 'bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white'
              }`}
            >
              <Play className="w-4 h-4" />
              {isGenerating ? 'Generating...' : 'Generate Schedule'}
            </button>
            {schedule && (
              <button
                onClick={handleExportSchedule}
                className="w-full flex items-center justify-center gap-2 py-2 mt-2 text-xs text-[#8A8F98] hover:text-[#EAECEF] bg-[#141517] border border-[#2C2E33] hover:border-[#5A5F68] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export Schedule
              </button>
            )}
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-2 py-2 space-y-0.5">
            {TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const warningBadge =
                tab.id === 'incidents' && stats.activeIncidents > 0 ? stats.activeIncidents :
                tab.id === 'warnings' && stats.warningCount > 0 ? stats.warningCount :
                null;

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-[#0D6EFD]/10 text-[#0D6EFD] border-l-2 border-[#0D6EFD]'
                      : 'text-[#8A8F98] hover:text-[#EAECEF] hover:bg-[#1F2125]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="flex-1 text-left">{tab.label}</span>
                  {warningBadge !== null && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 ${
                      tab.id === 'warnings' ? 'bg-[#DC3545] text-white' : 'bg-[#DC3545]/20 text-[#DC3545]'
                    }`}>
                      {warningBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Stats */}
          <div className="px-3 py-3 border-t border-[#2C2E33] space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#8A8F98]">Pending</span>
              <span className="font-mono text-[#EAECEF]">{stats.pending}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#8A8F98]">In Progress</span>
              <span className="font-mono text-[#EAECEF]">{stats.inProgress}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#8A8F98]">Completed</span>
              <span className="font-mono text-emerald-400">{stats.completed}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#8A8F98]">Total Meters</span>
              <span className="font-mono text-[#EAECEF]">{stats.totalMeters.toLocaleString()}m</span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-3 py-3 border-t border-[#2C2E33] space-y-2">
            <button
              onClick={openSettings}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#8A8F98] hover:text-[#EAECEF] hover:bg-[#1F2125] transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
            <button
              onClick={() => {
                if (confirm('Load 6 example orders?')) loadExampleData();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#8A8F98] hover:text-[#EAECEF] hover:bg-[#1F2125] transition-colors"
            >
              <Package className="w-3.5 h-3.5" />
              Load Examples
            </button>
            <button
              onClick={() => {
                if (confirm('Clear ALL data? This cannot be undone.')) clearAllData();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#8A8F98] hover:text-[#DC3545] hover:bg-[#1F2125] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {activeTab === 'orders' && <OrdersView />}
          {activeTab === 'incidents' && <IncidentsView />}
          {activeTab === 'schedule' && schedule && <ScheduleView schedule={schedule} />}
          {activeTab === 'schedule' && !schedule && <EmptySchedule />}
          {activeTab === 'warnings' && <WarningsView />}
        </main>
      </div>

      {/* Overlays */}
      <ToastContainer />
      {isOrderFormOpen && <OrderFormDialog orderId={editingOrderId} />}
      {isIncidentFormOpen && <IncidentFormDialog />}
      {isDecisionDialogOpen && <DecisionDialog />}
      {isSettingsOpen && <SettingsPanel />}
    </div>
  );
}

function EmptySchedule() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-[#5A5F68]">
      <CalendarDays className="w-12 h-12 mb-4 opacity-30" />
      <p className="text-lg font-medium text-[#8A8F98]">No Schedule Generated</p>
      <p className="text-sm mt-1">Add orders and click "Generate Schedule" to begin</p>
    </div>
  );
}

export default App;
