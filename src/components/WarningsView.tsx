import { AlertTriangle, Clock, MessageSquare } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, differenceInDays } from 'date-fns';

export function WarningsView() {
  const { orders, schedule, openDecisionDialog } = useAppStore();

  // Collect flagged orders from schedule or compute from orders
  const flaggedOrders = schedule?.summary.flagged_orders ?? [];

  // Also find orders nearing deadline without decisions
  const ordersNeedingDecision = orders.filter(o => {
    const daysLeft = differenceInDays(new Date(o.deadline), new Date());
    return (
      daysLeft <= 2 &&
      o.deadline_decision === 'none' &&
      o.status !== 'completed' &&
      o.status !== 'cancelled'
    );
  });

  const allWarnings = [...flaggedOrders];

  // Add orders needing decision that aren't in flagged
  for (const order of ordersNeedingDecision) {
    if (!allWarnings.find(w => w.order_id === order.order_id)) {
      allWarnings.push({
        order_id: order.order_id,
        customer_name: order.customer_name,
        whatsapp_number: order.whatsapp_number,
        flags: ['Nearing deadline - decision required'],
        completion_date: null,
        expected_completion: null,
        deadline: order.deadline,
        days_until_deadline: differenceInDays(new Date(order.deadline), new Date()),
        total_meters: order.required_meters,
        meters_completed: order.meters_completed,
        percent_complete: order.percent_complete,
        notes: order.notes,
        deadline_decision: order.deadline_decision,
        deadline_decision_notes: order.deadline_decision_notes,
      });
    }
  }

  // Sort by urgency (days left)
  allWarnings.sort((a, b) => (a.days_until_deadline ?? 99) - (b.days_until_deadline ?? 99));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#EAECEF]">Deadline Warnings</h2>
        <span className="text-xs text-[#8A8F98] bg-[#141517] px-2 py-1 border border-[#2C2E33]">
          {allWarnings.length} warnings
        </span>
      </div>

      {allWarnings.length === 0 ? (
        <div className="text-center py-16 text-[#5A5F68]">
          <AlertTriangle className="w-8 h-8 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No warnings at this time</p>
          <p className="text-xs mt-1">Generate a schedule to see deadline analysis</p>
        </div>
      ) : (
        <div className="space-y-3">
          {allWarnings.map(warning => (
            <WarningCard
              key={warning.order_id}
              warning={warning}
              onDecide={() => openDecisionDialog(warning.order_id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface WarningCardProps {
  warning: import('@/types').FlaggedOrder;
  onDecide: () => void;
}

function WarningCard({ warning, onDecide }: WarningCardProps) {
  const daysLeft = warning.days_until_deadline ?? 0;
  const isCritical = daysLeft <= 1;
  const isWarning = daysLeft <= 3;

  const borderColor = isCritical ? 'border-[#DC3545]/40' : isWarning ? 'border-[#FFC107]/30' : 'border-[#2C2E33]';
  const bgColor = isCritical ? 'bg-[#DC3545]/5' : 'bg-[#141517]';

  return (
    <div className={`border ${borderColor} ${bgColor} p-4 space-y-3`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <AlertTriangle className={`w-5 h-5 ${isCritical ? 'text-[#DC3545]' : 'text-[#FFC107]'}`} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-[#0D6EFD]">{warning.order_id}</span>
              <span className="text-sm font-medium text-[#EAECEF]">{warning.customer_name}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-[#8A8F98]">
              <Clock className="w-3 h-3" />
              <span>{warning.deadline ? format(new Date(warning.deadline), 'MMM dd') : 'N/A'}</span>
              <span className={`font-bold ${isCritical ? 'text-[#DC3545]' : 'text-[#FFC107]'}`}>
                ({daysLeft <= 0 ? 'OVERDUE' : `${daysLeft}d left`})
              </span>
              <span className="text-[#5A5F68]">·</span>
              <span>{warning.percent_complete.toFixed(0)}% done</span>
            </div>
          </div>
        </div>

        {warning.deadline_decision === 'none' ? (
          <button
            onClick={onDecide}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white text-xs transition-colors"
          >
            <MessageSquare className="w-3 h-3" />
            Decide
          </button>
        ) : (
          <span className="text-[10px] px-2 py-1 bg-[#1F2125] text-[#8A8F98] border border-[#2C2E33] uppercase">
            {warning.deadline_decision.replace(/_/g, ' ')}
          </span>
        )}
      </div>

      {/* Flags */}
      <div className="flex flex-wrap gap-2">
        {warning.flags.map((flag, i) => (
          <span
            key={i}
            className={`text-[10px] px-2 py-0.5 border ${
              flag.includes('Blocked') || flag.includes('deadline')
                ? 'text-[#DC3545] border-[#DC3545]/30 bg-[#DC3545]/10'
                : flag.includes('overtime')
                ? 'text-[#FFC107] border-[#FFC107]/30 bg-[#FFC107]/10'
                : flag.includes('kompor')
                ? 'text-orange-400 border-orange-400/30 bg-orange-400/10'
                : 'text-[#8A8F98] border-[#2C2E33]'
            }`}
          >
            {flag}
          </span>
        ))}
      </div>

      {warning.deadline_decision_notes && (
        <div className="text-xs text-[#5A5F68] bg-[#0A0B0D] px-3 py-2">
          {warning.deadline_decision_notes}
        </div>
      )}
    </div>
  );
}
