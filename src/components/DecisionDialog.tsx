import { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { OrderDecision } from '@/types';
import { format, addDays, differenceInDays } from 'date-fns';

const DECISIONS: { value: OrderDecision; label: string; description: string }[] = [
  { value: 'push_production', label: 'Push Production', description: 'Work overtime to complete on time' },
  { value: 'inform_customer', label: 'Inform Customer', description: 'Notify about potential delay' },
  { value: 'extend_deadline', label: 'Extend Deadline', description: 'Negotiate a new deadline' },
  { value: 'cancel_order', label: 'Cancel Order', description: 'Customer agrees to cancel' },
];

export function DecisionDialog() {
  const { orders, decisionOrderId, makeDecision, closeDecisionDialog } = useAppStore();
  const order = orders.find(o => o.order_id === decisionOrderId);

  const [decision, setDecision] = useState<OrderDecision>('none');
  const [notes, setNotes] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [error, setError] = useState('');

  if (!order) return null;

  const daysLeft = differenceInDays(new Date(order.deadline), new Date());

  const handleSubmit = () => {
    if (decision === 'none') {
      setError('Please select a decision');
      return;
    }
    if (decision === 'extend_deadline' && !newDeadline) {
      setError('Please select a new deadline');
      return;
    }

    makeDecision(order.order_id, decision, notes, newDeadline || undefined);
    closeDecisionDialog();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeDecisionDialog} />
      <div className="relative w-full max-w-md bg-[#0A0B0D] border border-[#FFC107]/30 animate-slide-in-bottom">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-[#2C2E33]">
          <AlertTriangle className="w-5 h-5 text-[#FFC107]" />
          <h2 className="text-lg font-semibold text-[#EAECEF]">Decision Required</h2>
          <button onClick={closeDecisionDialog} className="ml-auto p-1.5 hover:bg-[#1F2125] rounded transition-colors">
            <X className="w-5 h-5 text-[#8A8F98]" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Order Info */}
          <div className="bg-[#141517] border border-[#2C2E33] p-4 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-xs text-[#8A8F98]">Order</span>
              <span className="text-sm font-mono text-[#EAECEF]">{order.order_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-xs text-[#8A8F98]">Customer</span>
              <span className="text-sm text-[#EAECEF]">{order.customer_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-xs text-[#8A8F98]">Deadline</span>
              <span className="text-sm text-[#EAECEF]">{format(new Date(order.deadline), 'yyyy-MM-dd')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-xs text-[#8A8F98]">Days Left</span>
              <span className={`text-sm font-bold ${daysLeft <= 2 ? 'text-[#DC3545]' : 'text-[#FFC107]'}`}>
                {daysLeft}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-xs text-[#8A8F98]">Progress</span>
              <span className="text-sm text-[#EAECEF]">{order.percent_complete.toFixed(1)}%</span>
            </div>
          </div>

          {/* Decision Options */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#8A8F98]">Select Decision</label>
            {DECISIONS.map(d => (
              <button
                key={d.value}
                onClick={() => { setDecision(d.value); setError(''); }}
                className={`w-full text-left px-4 py-3 border transition-colors ${
                  decision === d.value
                    ? 'border-[#0D6EFD] bg-[#0D6EFD]/10'
                    : 'border-[#2C2E33] bg-[#141517] hover:border-[#5A5F68]'
                }`}
              >
                <div className="text-sm font-medium text-[#EAECEF]">{d.label}</div>
                <div className="text-xs text-[#8A8F98]">{d.description}</div>
              </button>
            ))}
          </div>

          {/* New Deadline (if extend) */}
          {decision === 'extend_deadline' && (
            <div>
              <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">New Deadline</label>
              <input
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                min={format(addDays(new Date(), 1), 'yyyy-MM-dd')}
                className="w-full"
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-[#8A8F98] mb-1.5">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add decision notes..."
              rows={2}
              className="w-full resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            onClick={handleSubmit}
            className="w-full py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors"
          >
            Save Decision
          </button>
        </div>
      </div>
    </div>
  );
}
