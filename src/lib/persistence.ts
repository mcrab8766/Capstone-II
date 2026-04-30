// ============================================
// Excel Persistence Layer
// Import/Export orders and incidents as Excel
// Replaces JSON-in-Excel-cells with clean flat columns
// ============================================

import * as XLSX from 'xlsx';
import type { Order, Incident } from '@/types';

// Export orders to Excel
export function exportOrdersToExcel(orders: Order[], filename: string = 'batik_orders.xlsx') {
  const data = orders.map(order => ({
    order_id: order.order_id,
    order_date: order.order_date ? new Date(order.order_date).toISOString().split('T')[0] : '',
    customer_name: order.customer_name,
    contact_person: order.contact_person,
    whatsapp_number: order.whatsapp_number,
    fabric_type: order.fabric_type,
    required_meters: order.required_meters,
    meters_completed: order.meters_completed,
    percent_complete: order.percent_complete.toFixed(1),
    status: order.status,
    num_colors: order.num_colors,
    colors: order.colors.map(c => `${c.name}(${c.darkness_score})`).join(', '),
    ink_thickness: order.ink_thickness,
    deadline: order.deadline ? new Date(order.deadline).toISOString().split('T')[0] : '',
    is_urgent: order.is_urgent ? 'Yes' : 'No',
    weather_sensitive: order.weather_sensitive ? 'Yes' : 'No',
    notes: order.notes,
    blocking_reason: order.blocking_reason,
    deadline_decision: order.deadline_decision,
    deadline_decision_notes: order.deadline_decision_notes,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Orders');

  // Add instructions sheet
  const instructions = [
    { Field: 'meters_completed', Description: 'Enter completed meters (0 to required_meters)', Editable: 'Yes' },
    { Field: 'percent_complete', Description: 'Auto-calculated from meters_completed', Editable: 'No' },
    { Field: 'notes', Description: 'Add any notes or issues', Editable: 'Yes' },
    { Field: 'deadline_decision', Description: 'none, push_production, inform_customer, extend_deadline, cancel_order', Editable: 'Yes' },
    { Field: 'deadline_decision_notes', Description: 'Notes about the decision made', Editable: 'Yes' },
  ];
  const instWs = XLSX.utils.json_to_sheet(instructions);
  XLSX.utils.book_append_sheet(wb, instWs, 'Instructions');

  XLSX.writeFile(wb, filename);
}

// Export incidents to Excel
export function exportIncidentsToExcel(incidents: Incident[], filename: string = 'batik_incidents.xlsx') {
  const data = incidents.map(incident => ({
    incident_id: incident.incident_id,
    incident_type: incident.incident_type,
    description: incident.description,
    affected_fabric_types: incident.affected_fabric_types.join(', '),
    affected_color_bases: incident.affected_color_bases.join(', '),
    start_date: incident.start_date ? new Date(incident.start_date).toISOString().split('T')[0] : '',
    expected_resolution: incident.expected_resolution ? new Date(incident.expected_resolution).toISOString().split('T')[0] : '',
    is_resolved: incident.is_resolved ? 'Yes' : 'No',
    resolution_notes: incident.resolution_notes,
    next_steps: incident.next_steps,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Incidents');
  XLSX.writeFile(wb, filename);
}

// Export schedule to Excel
export function exportScheduleToExcel(
  schedule: import('@/types').ProductionSchedule,
  orderMap: Map<string, Order>,
  filename: string = 'batik_schedule.xlsx'
) {
  const data: Record<string, unknown>[] = [];

  for (const day of schedule.days) {
    for (const work of day.work_items) {
      const order = orderMap.get(work.order_id);
      data.push({
        date: day.date,
        order_id: work.order_id,
        customer: order?.customer_name || '',
        meters: work.meters_assigned,
        overtime: work.uses_overtime ? 'Yes' : 'No',
        kompor: work.uses_kompor ? 'Yes' : 'No',
        hours: work.estimated_hours.toFixed(1),
        sequence: work.sequence_order,
      });
    }
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Schedule');
  XLSX.writeFile(wb, filename);
}

// Import orders from Excel
export function importOrdersFromExcel(
  file: File,
  existingOrders: Order[]
): Promise<{ updatedOrders: Order[]; errors: string[] }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    const errors: string[] = [];

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

        const existingLookup = new Map(existingOrders.map(o => [o.order_id, o]));
        const updatedOrders = [...existingOrders];

        for (const row of rows) {
          const orderId = String(row.order_id || '');
          if (!orderId) {
            errors.push('Row skipped: missing order_id');
            continue;
          }

          const existing = existingLookup.get(orderId);
          if (!existing) {
            errors.push(`Order ${orderId}: Not found in existing orders`);
            continue;
          }

          // Update meters_completed if present
          if (row.meters_completed !== undefined) {
            try {
              const meters = Number(row.meters_completed);
              if (!isNaN(meters)) {
                existing.meters_completed = Math.min(meters, existing.required_meters);
                existing.percent_complete = existing.required_meters > 0
                  ? (existing.meters_completed / existing.required_meters) * 100
                  : 0;

                if (existing.meters_completed >= existing.required_meters) {
                  existing.status = 'completed';
                  existing.completed_date = new Date().toISOString();
                  existing.percent_complete = 100;
                } else if (existing.meters_completed > 0) {
                  existing.status = 'in_progress';
                }
              }
            } catch {
              errors.push(`Order ${orderId}: Invalid meters_completed value`);
            }
          }

          // Update notes
          if (row.notes !== undefined && row.notes !== '') {
            existing.notes = String(row.notes);
          }

          // Update deadline decision
          if (row.deadline_decision !== undefined && row.deadline_decision !== '') {
            const decision = String(row.deadline_decision);
            if (['none', 'push_production', 'inform_customer', 'extend_deadline', 'cancel_order'].includes(decision)) {
              existing.deadline_decision = decision as Order['deadline_decision'];
            }
          }

          if (row.deadline_decision_notes !== undefined) {
            existing.deadline_decision_notes = String(row.deadline_decision_notes);
          }
        }

        resolve({ updatedOrders, errors });
      } catch (err) {
        errors.push(`Import error: ${err instanceof Error ? err.message : String(err)}`);
        resolve({ updatedOrders: existingOrders, errors });
      }
    };

    reader.readAsArrayBuffer(file);
  });
}
