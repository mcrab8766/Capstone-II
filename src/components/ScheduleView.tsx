import { useMemo } from 'react';
import { Calendar, Clock, Flame, AlertTriangle, TrendingUp } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { ProductionSchedule } from '@/types';
import { format, parseISO, isWeekend } from 'date-fns';

interface ScheduleViewProps {
  schedule: ProductionSchedule;
}

export function ScheduleView({ schedule }: ScheduleViewProps) {
  const { orders } = useAppStore();
  const orderMap = useMemo(() => new Map(orders.map(o => [o.order_id, o])), [orders]);

  const { summary } = schedule;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#EAECEF]">Production Schedule</h2>
          <p className="text-xs text-[#8A8F98] mt-0.5">
            Generated {format(new Date(schedule.generated_at), 'MMM dd, HH:mm')} ·
            <span className={schedule.is_testing_mode ? 'text-[#FFC107]' : 'text-[#0D6EFD]'}>
              {schedule.is_testing_mode ? ' Testing Mode' : ' H-1 Mode'}
            </span>
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard
          icon={<Calendar className="w-4 h-4 text-[#0D6EFD]" />}
          label="Total Days"
          value={summary.total_days.toString()}
        />
        <SummaryCard
          icon={<TrendingUp className="w-4 h-4 text-[#EAECEF]" />}
          label="Total Meters"
          value={`${summary.total_meters.toLocaleString()}m`}
        />
        <SummaryCard
          icon={<Clock className="w-4 h-4 text-[#FFC107]" />}
          label="Overtime"
          value={`${summary.total_overtime_meters.toLocaleString()}m`}
        />
        <SummaryCard
          icon={<Flame className="w-4 h-4 text-orange-400" />}
          label="Kompor Uses"
          value={summary.total_kompor_uses.toString()}
        />
      </div>

      {/* Flagged Orders Alert */}
      {summary.flagged_orders.length > 0 && (
        <div className="border border-[#FFC107]/30 bg-[#FFC107]/5 px-4 py-3 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-[#FFC107] shrink-0" />
          <div>
            <span className="text-sm font-medium text-[#FFC107]">{summary.flagged_orders.length} flagged orders</span>
            <span className="text-xs text-[#8A8F98] ml-2">· {summary.orders_needing_decision} needing decision</span>
          </div>
        </div>
      )}

      {/* Blocked/Rejected */}
      {(summary.blocked_orders_count > 0 || summary.rejected_orders_count > 0) && (
        <div className="flex gap-3">
          {summary.blocked_orders_count > 0 && (
            <div className="border border-[#DC3545]/30 bg-[#DC3545]/5 px-4 py-2">
              <span className="text-xs text-[#DC3545]">{summary.blocked_orders_count} blocked by incidents</span>
            </div>
          )}
          {summary.rejected_orders_count > 0 && (
            <div className="border border-orange-500/30 bg-orange-500/5 px-4 py-2">
              <span className="text-xs text-orange-400">{summary.rejected_orders_count} rejected (urgent capacity)</span>
            </div>
          )}
        </div>
      )}

      {/* Daily Schedule */}
      <div className="space-y-3">
        {schedule.days.map(day => (
          <DayCard key={day.date} day={day} orderMap={orderMap} />
        ))}
      </div>

      {/* Unscheduled Orders */}
      {schedule.unscheduled_order_ids.length > 0 && (
        <div className="border border-[#DC3545]/30 bg-[#141517]">
          <div className="px-4 py-3 border-b border-[#2C2E33]">
            <h3 className="text-sm font-semibold text-[#DC3545]">
              Unscheduled Orders ({schedule.unscheduled_order_ids.length})
            </h3>
          </div>
          <div className="divide-y divide-[#2C2E33]">
            {schedule.unscheduled_order_ids.map(oid => {
              const order = orderMap.get(oid);
              if (!order) return null;
              return (
                <div key={oid} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs text-[#0D6EFD]">{oid}</span>
                    <span className="text-sm text-[#EAECEF] ml-2">{order.customer_name}</span>
                  </div>
                  <span className="text-xs text-[#DC3545]">{order.blocking_reason || order.status}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="border border-[#2C2E33] bg-[#141517] p-4">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-xs text-[#8A8F98]">{label}</span>
      </div>
      <div className="text-xl font-bold font-mono-tabular text-[#EAECEF]">{value}</div>
    </div>
  );
}

function DayCard({ day, orderMap }: { day: import('@/types').DaySchedule; orderMap: Map<string, import('@/types').Order> }) {
  const date = parseISO(day.date);
  const isWknd = isWeekend(date);
  const regularPct = (day.regular_capacity_used / (day.regular_capacity_used + day.remaining_regular_capacity)) * 100;
  const overtimePct = day.overtime_available
    ? (day.overtime_capacity_used / (day.overtime_capacity_used + day.remaining_overtime_capacity)) * 100
    : 0;

  return (
    <div className="border border-[#2C2E33] bg-[#141517] overflow-hidden">
      {/* Day Header */}
      <div className="px-4 py-3 border-b border-[#2C2E33] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-[#EAECEF]">{format(date, 'EEEE')}</span>
          <span className="text-xs text-[#8A8F98]">{format(date, 'MMM dd, yyyy')}</span>
          {isWknd && <span className="text-[10px] text-[#DC3545] bg-[#DC3545]/10 px-1.5 py-0.5">WEEKEND</span>}
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-[#8A8F98]">
            <span className="text-[#EAECEF] font-mono">{day.regular_capacity_used.toLocaleString()}m</span> regular
          </span>
          {day.overtime_capacity_used > 0 && (
            <span className="text-[#FFC107]">
              <span className="font-mono">{day.overtime_capacity_used.toLocaleString()}m</span> OT
            </span>
          )}
        </div>
      </div>

      {/* Capacity Bar */}
      <div className="px-4 py-2 border-b border-[#2C2E33]">
        <div className="flex h-2 bg-[#0A0B0D]">
          <div
            className="bg-[#0D6EFD] transition-all duration-75"
            style={{ width: `${Math.min(regularPct, 100)}%` }}
          />
          {overtimePct > 0 && (
            <div
              className="bg-[#FFC107] transition-all duration-75"
              style={{ width: `${Math.min(overtimePct, 100)}%` }}
            />
          )}
        </div>
      </div>

      {/* Work Items */}
      {day.work_items.length > 0 && (
        <div className="divide-y divide-[#2C2E33]">
          {day.work_items.map(work => {
            const order = orderMap.get(work.order_id);
            return (
              <div key={`${work.order_id}-${work.sequence_order}`} className="px-4 py-2.5 flex items-center justify-between hover:bg-[#1F2125]/50 transition-colors">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#5A5F68] font-mono w-4">{work.sequence_order}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#0D6EFD]">{work.order_id}</span>
                      {order && <span className="text-sm text-[#EAECEF]">{order.customer_name}</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[#8A8F98]">{work.meters_assigned.toLocaleString()}m</span>
                      <span className="text-xs text-[#5A5F68]">·</span>
                      <span className="text-xs text-[#8A8F98]">{work.estimated_hours.toFixed(1)}h</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {work.uses_overtime && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-[#FFC107]/10 text-[#FFC107] border border-[#FFC107]/30">
                      OT
                    </span>
                  )}
                  {work.uses_kompor && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-orange-500/10 text-orange-400 border border-orange-500/30 flex items-center gap-1">
                      <Flame className="w-3 h-3" />
                      KOMPOR
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
