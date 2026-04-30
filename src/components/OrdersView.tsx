import { useState, useMemo } from 'react';
import { Plus, Search, Trash2, Edit3, TrendingUp, Filter, Download, Upload } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { exportOrdersToExcel, importOrdersFromExcel } from '@/lib/persistence';
import type { Order, OrderStatus } from '@/types';
import { format, differenceInDays } from 'date-fns';

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
  in_progress: 'text-blue-400 bg-blue-400/10 border-blue-400/30',
  completed: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
  rejected: 'text-red-400 bg-red-400/10 border-red-400/30',
  blocked: 'text-red-400 bg-red-400/10 border-red-400/30',
  cancelled: 'text-gray-400 bg-gray-400/10 border-gray-400/30',
  delayed: 'text-orange-400 bg-orange-400/10 border-orange-400/30',
};

export function OrdersView() {
  const { orders, openOrderForm, deleteOrder, addToast } = useAppStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'deadline' | 'meters' | 'priority'>('deadline');

  const filteredOrders = useMemo(() => {
    let result = [...orders];

    // Search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(o =>
        o.order_id.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.contact_person.toLowerCase().includes(q) ||
        o.whatsapp_number.includes(q)
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter(o => o.status === statusFilter);
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'deadline') {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      }
      if (sortBy === 'meters') {
        return b.required_meters - a.required_meters;
      }
      // priority: urgent first, then deadline
      if (a.is_urgent !== b.is_urgent) return a.is_urgent ? -1 : 1;
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });

    return result;
  }, [orders, search, statusFilter, sortBy]);

  const handleExport = () => {
    exportOrdersToExcel(orders);
    addToast({ type: 'success', message: 'Orders exported to Excel' });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { updatedOrders, errors } = await importOrdersFromExcel(file, orders);
    useAppStore.setState({ orders: updatedOrders });
    if (errors.length > 0) {
      addToast({ type: 'warning', message: `Import completed with ${errors.length} errors` });
    } else {
      addToast({ type: 'success', message: 'Orders imported successfully' });
    }
    e.target.value = '';
  };

  const getDaysLeft = (order: Order) => {
    return differenceInDays(new Date(order.deadline), new Date());
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-[#EAECEF]">Orders</h2>
          <span className="text-xs text-[#8A8F98] bg-[#141517] px-2 py-1 border border-[#2C2E33]">
            {filteredOrders.length} of {orders.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 px-3 py-2 bg-[#141517] border border-[#2C2E33] hover:border-[#5A5F68] text-xs text-[#8A8F98] hover:text-[#EAECEF] transition-colors cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import
            <input type="file" accept=".xlsx,.xls" onChange={handleImport} className="hidden" />
          </label>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#141517] border border-[#2C2E33] hover:border-[#5A5F68] text-xs text-[#8A8F98] hover:text-[#EAECEF] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            onClick={() => openOrderForm()}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5A5F68]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search orders..."
            className="w-full pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'all')}
          className="text-sm"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="blocked">Blocked</option>
          <option value="cancelled">Cancelled</option>
          <option value="delayed">Delayed</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'deadline' | 'meters' | 'priority')}
          className="text-sm"
        >
          <option value="deadline">Sort: Deadline</option>
          <option value="meters">Sort: Meters</option>
          <option value="priority">Sort: Priority</option>
        </select>
      </div>

      {/* Orders Table */}
      {filteredOrders.length === 0 ? (
        <div className="text-center py-16 text-[#5A5F68]">
          <Filter className="w-8 h-8 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No orders found</p>
          <p className="text-xs mt-1">Add an order or adjust filters</p>
        </div>
      ) : (
        <div className="border border-[#2C2E33] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#141517] border-b border-[#2C2E33]">
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Order ID</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Customer</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Fabric</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Meters</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Colors</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Deadline</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Status</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-[#8A8F98] uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2C2E33]">
                {filteredOrders.map(order => {
                  const daysLeft = getDaysLeft(order);
                  return (
                    <tr key={order.order_id} className="hover:bg-[#141517]/50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-[#0D6EFD]">{order.order_id}</td>
                      <td className="px-4 py-3">
                        <div className="text-[#EAECEF]">{order.customer_name}</div>
                        {order.contact_person && (
                          <div className="text-xs text-[#5A5F68]">{order.contact_person}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs capitalize">{order.fabric_type}</span>
                        {order.is_urgent && (
                          <span className="ml-2 text-[10px] font-bold text-[#DC3545]">URGENT</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular">
                        <div className="text-[#EAECEF]">{order.required_meters.toLocaleString()}m</div>
                        <div className="text-xs text-[#5A5F68]">{order.percent_complete.toFixed(0)}%</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {order.colors.map((c, i) => (
                            <span
                              key={i}
                              className="w-4 h-4 border border-[#2C2E33]"
                              style={{ backgroundColor: c.hex || '#888' }}
                              title={`${c.name} (${c.darkness_score})`}
                            />
                          ))}
                          <span className="text-xs text-[#5A5F68] ml-1">({order.num_colors})</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[#EAECEF]">{format(new Date(order.deadline), 'MMM dd')}</div>
                        <div className={`text-xs ${daysLeft <= 2 ? 'text-[#DC3545]' : daysLeft <= 5 ? 'text-[#FFC107]' : 'text-[#5A5F68]'}`}>
                          {daysLeft <= 0 ? 'OVERDUE' : `${daysLeft}d left`}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-block px-2 py-0.5 text-[10px] font-medium uppercase border ${STATUS_COLORS[order.status]}`}>
                          {order.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => useAppStore.getState().openDecisionDialog(order.order_id)}
                            className="p-1.5 hover:bg-[#1F2125] text-[#8A8F98] hover:text-[#FFC107] transition-colors"
                            title="Make Decision"
                          >
                            <TrendingUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openOrderForm(order.order_id)}
                            className="p-1.5 hover:bg-[#1F2125] text-[#8A8F98] hover:text-[#0D6EFD] transition-colors"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete order ${order.order_id}?`)) {
                                deleteOrder(order.order_id);
                              }
                            }}
                            className="p-1.5 hover:bg-[#1F2125] text-[#8A8F98] hover:text-[#DC3545] transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
