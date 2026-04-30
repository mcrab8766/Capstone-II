// ============================================
// Heuristic Scheduler - Pure Function
// Fixes ALL critical bugs from original Python:
// 1. NEVER mutates source orders (uses remainingMeters map)
// 2. Skips weekends (proper working days)
// 3. Uses weather condition properly
// 4. Immutable orders - computes fresh schedule
// 5. Incidents always passed for blocked reasons
// ============================================

import {
  type Order,
  type Incident,
  type ProductionSchedule,
  type DaySchedule,
  type ScheduledWork,
  type SchedulerConfig,
  type ScheduleSummary,
  type FlaggedOrder,
  type SchedulerConfigOutput,
  DEFAULT_SCHEDULER_CONFIG,
} from '@/types';

import { format, addDays, differenceInDays, parseISO, isWeekend as dateFnsIsWeekend } from 'date-fns';

// --- Pure utility functions ---

function isWeekend(date: Date): boolean {
  return dateFnsIsWeekend(date);
}

function getNextWorkingDay(date: Date): Date {
  let next = addDays(date, 1);
  while (isWeekend(next)) {
    next = addDays(next, 1);
  }
  return next;
}

function addWorkingDays(date: Date, days: number): Date {
  let result = new Date(date);
  for (let i = 0; i < days; i++) {
    result = getNextWorkingDay(result);
  }
  return result;
}

function getBaseColors(colors: Order['colors']): string[] {
  return [...new Set(colors.map(c => c.base_color))];
}

function getAverageDarknessScore(colors: Order['colors']): number {
  if (!colors.length) return 0;
  return colors.reduce((sum, c) => sum + c.darkness_score, 0) / colors.length;
}

function hasWhiteBase(colors: Order['colors']): boolean {
  return colors.some(c => c.is_white_base);
}

function getRemainingMeters(order: Order): number {
  return Math.max(0, order.required_meters - order.meters_completed);
}

function daysUntilDeadline(order: Order, fromDate: Date): number {
  const deadline = parseISO(order.deadline);
  return differenceInDays(deadline, fromDate);
}

function isBlockedByIncidents(order: Order, incidents: Incident[]): { blocked: boolean; reasons: string[]; incidentIds: string[] } {
  const activeIncidents = incidents.filter(i => !i.is_resolved);
  const blockingIds: string[] = [];
  const reasons: string[] = [];

  for (const incident of activeIncidents) {
    let affects = true;

    // Check fabric type filter
    if (incident.affected_fabric_types.length > 0) {
      if (!incident.affected_fabric_types.includes(order.fabric_type)) {
        affects = false;
      }
    }

    // Check color base filter
    if (affects && incident.affected_color_bases.length > 0) {
      const orderBases = new Set(getBaseColors(order.colors));
      const incidentBases = new Set(incident.affected_color_bases);
      const hasOverlap = [...orderBases].some(b => incidentBases.has(b));
      if (!hasOverlap) {
        affects = false;
      }
    }

    if (affects) {
      blockingIds.push(incident.incident_id);
      reasons.push(`${incident.incident_type}: ${incident.description}${incident.next_steps ? ` | Next steps: ${incident.next_steps}` : ''}${incident.expected_resolution ? ` | Expected: ${incident.expected_resolution}` : ''}`);
    }
  }

  return { blocked: blockingIds.length > 0, reasons, incidentIds: blockingIds };
}

// --- Priority calculation ---

interface PriorityInput {
  order: Order;
  config: SchedulerConfig;
  currentDate: Date;
  previousColors: Set<string>;
}

function calculatePriority({ order, config, currentDate, previousColors }: PriorityInput): number {
  let score = 0;

  // URGENT flag (highest priority)
  if (order.is_urgent) {
    score += 1000.0 * config.urgent_weight;
  }

  // Deadline proximity
  const daysUntil = daysUntilDeadline(order, currentDate);
  if (daysUntil < 0) {
    score += 500.0;
  } else if (daysUntil < 3) {
    score += 200.0 * config.deadline_weight;
  } else if (daysUntil < 7) {
    score += 100.0 * config.deadline_weight;
  } else {
    score += 50.0 * config.deadline_weight;
  }

  // Number of colors
  score += order.num_colors * 10.0 * config.num_colors_weight;

  // Color-mix efficiency bonus
  const orderBaseColors = new Set(getBaseColors(order.colors));
  const sharedColors = [...orderBaseColors].filter(c => previousColors.has(c));
  if (sharedColors.length > 0) {
    score += sharedColors.length * 5.0 * config.color_mix_weight;
  }

  // Order size
  const sizeFactor = getRemainingMeters(order) / 1000.0;
  score += sizeFactor * config.size_weight;

  // Blocking risk
  if (order.will_block) {
    score += 30.0 * config.blocking_weight;
  }

  // Darkness score
  const avgDarkness = getAverageDarknessScore(order.colors);
  if (avgDarkness > config.darkness_threshold) {
    score += 25.0 * config.darkness_weight;
  }

  // Weather sensitivity
  if (config.weather_condition === 'cloudy' && hasWhiteBase(order.colors)) {
    score += 20.0;
  }

  // External blockers (penalty)
  if (order.blocking_incidents.length > 0) {
    score -= 200.0;
  }

  // Arrival time (FIFO)
  const orderDate = parseISO(order.order_date);
  const daysSinceOrder = differenceInDays(currentDate, orderDate);
  if (daysSinceOrder > 0) {
    score += Math.min(daysSinceOrder * 2.0, 20.0);
  }

  return score;
}

// --- Estimate hours ---

function estimateHours(meters: number, order: Order): number {
  const baseRate = 450.0;
  const colorFactor = 1.0 + (order.num_colors - 1) * 0.1;

  let thicknessFactor = 1.0;
  if (order.ink_thickness === 'thick') thicknessFactor = 1.2;
  else if (order.ink_thickness === 'thin') thicknessFactor = 0.9;

  const avgDarkness = getAverageDarknessScore(order.colors);
  const darknessFactor = 1.0 + (avgDarkness - 2) * 0.05;

  const adjustedRate = baseRate / (colorFactor * thicknessFactor * darknessFactor);
  return meters / adjustedRate;
}

// --- Main scheduling function (PURE - never mutates inputs) ---

export function generateSchedule(
  orders: Order[],
  incidents: Incident[],
  config: SchedulerConfig = DEFAULT_SCHEDULER_CONFIG
): ProductionSchedule {
  // Determine start date
  let startDate: Date;
  if (config.testing_mode) {
    startDate = new Date();
  } else {
    startDate = addDays(new Date(), 1);
  }
  startDate.setHours(0, 0, 0, 0);

  // Skip weekend if start date is a weekend
  while (isWeekend(startDate)) {
    startDate = addDays(startDate, 1);
  }

  const configOutput: SchedulerConfigOutput = {
    algorithm: 'heuristic_priority_score',
    allow_overtime: config.allow_overtime,
    weather: config.weather_condition,
    testing_mode: config.testing_mode,
  };

  // Track remaining meters internally - NEVER mutate source orders
  const remainingMeters = new Map<string, number>();
  for (const order of orders) {
    remainingMeters.set(order.order_id, getRemainingMeters(order));
  }

  // Check incidents against orders
  const blockedOrderIds: string[] = [];
  const blockedReasons = new Map<string, string>();
  const unblockedOrders: Order[] = [];

  for (const order of orders) {
    const { blocked, reasons } = isBlockedByIncidents(order, incidents);
    if (blocked) {
      blockedOrderIds.push(order.order_id);
      blockedReasons.set(order.order_id, reasons.join('; '));
    } else {
      unblockedOrders.push(order);
    }
  }

  // Filter active orders (pending or in_progress)
  const activeOrders = unblockedOrders.filter(
    o => o.status === 'pending' || o.status === 'in_progress'
  );

  // Separate urgent orders
  const urgentOrders = activeOrders.filter(o => o.is_urgent);
  const regularOrders = activeOrders.filter(o => !o.is_urgent);

  // Check if urgent orders can be accommodated
  const acceptedUrgent: Order[] = [];
  const rejectedOrderIds: string[] = [];

  for (const urgentOrder of urgentOrders) {
    const dailyCapacity = config.capacity.aggregate_daily_capacity;
    const overtimeCapacity = config.allow_overtime ? config.capacity.overtime_capacity : 0;
    const total3DayCapacity = 3 * (dailyCapacity + overtimeCapacity);

    if (getRemainingMeters(urgentOrder) <= total3DayCapacity) {
      acceptedUrgent.push(urgentOrder);
    } else {
      rejectedOrderIds.push(urgentOrder.order_id);
    }
  }

  const allOrdersToSchedule = [...acceptedUrgent, ...regularOrders];

  // Schedule orders
  const days: DaySchedule[] = [];
  let currentDate = new Date(startDate);
  const maxDate = addWorkingDays(startDate, config.max_scheduling_horizon);
  const ordersToSchedule = [...allOrdersToSchedule];
  const scheduledOrderIds = new Set<string>();

  while (ordersToSchedule.length > 0 && currentDate <= maxDate) {
    // Skip weekends
    if (isWeekend(currentDate)) {
      currentDate = addDays(currentDate, 1);
      continue;
    }

    const daySchedule = createDaySchedule(currentDate, config);
    const currentDayColors = new Set<string>();

    // Sort orders by priority
    const sortedOrders = sortByPriority(ordersToSchedule, config, currentDate, currentDayColors);

    const ordersCompleted: Order[] = [];

    for (const order of sortedOrders) {
      const remaining = remainingMeters.get(order.order_id) ?? 0;
      if (remaining <= 0) {
        ordersCompleted.push(order);
        scheduledOrderIds.add(order.order_id);
        continue;
      }

      const regularCapacity = daySchedule.remaining_regular_capacity;
      const avgDarkness = getAverageDarknessScore(order.colors);

      const canUseOvertime =
        !order.will_block &&
        avgDarkness < config.darkness_threshold &&
        config.allow_overtime &&
        daySchedule.overtime_available;

      const overtimeCapacity = canUseOvertime ? daySchedule.remaining_overtime_capacity : 0;

      const needsKompor =
        order.is_urgent &&
        config.weather_condition !== 'normal' &&
        order.weather_sensitive &&
        config.allow_kompor;

      const totalAvailable = regularCapacity + overtimeCapacity;

      if (remaining <= totalAvailable) {
        // Order can be completed today
        const metersInRegular = Math.min(remaining, regularCapacity);
        let remainingAfterRegular = remaining - metersInRegular;

        const metersInOvertime =
          remainingAfterRegular > 0 && canUseOvertime
            ? Math.min(remainingAfterRegular, overtimeCapacity)
            : 0;

        if (metersInRegular > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInRegular,
            uses_overtime: false,
            uses_kompor: false,
            estimated_hours: estimateHours(metersInRegular, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.regular_capacity_used += metersInRegular;
          daySchedule.remaining_regular_capacity -= metersInRegular;
        }

        if (metersInOvertime > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInOvertime,
            uses_overtime: true,
            uses_kompor: needsKompor,
            estimated_hours: estimateHours(metersInOvertime, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.overtime_capacity_used += metersInOvertime;
          daySchedule.remaining_overtime_capacity -= metersInOvertime;
        }

        remainingMeters.set(order.order_id, 0);
        ordersCompleted.push(order);
        scheduledOrderIds.add(order.order_id);
        for (const bc of getBaseColors(order.colors)) currentDayColors.add(bc);
      } else {
        // Order is too large - schedule what we can
        const metersInRegular = regularCapacity;
        let remainingAfterRegular = remaining - metersInRegular;

        const metersInOvertime =
          canUseOvertime ? Math.min(remainingAfterRegular, overtimeCapacity) : 0;
        remainingAfterRegular -= metersInOvertime;

        if (metersInRegular > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInRegular,
            uses_overtime: false,
            uses_kompor: false,
            estimated_hours: estimateHours(metersInRegular, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.regular_capacity_used += metersInRegular;
          daySchedule.remaining_regular_capacity -= metersInRegular;
        }

        if (metersInOvertime > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInOvertime,
            uses_overtime: true,
            uses_kompor: needsKompor,
            estimated_hours: estimateHours(metersInOvertime, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.overtime_capacity_used += metersInOvertime;
          daySchedule.remaining_overtime_capacity -= metersInOvertime;
        }

        remainingMeters.set(order.order_id, remainingAfterRegular);
        for (const bc of getBaseColors(order.colors)) currentDayColors.add(bc);
      }
    }

    // Remove completed orders from scheduling queue
    for (const completed of ordersCompleted) {
      const idx = ordersToSchedule.findIndex(o => o.order_id === completed.order_id);
      if (idx !== -1) {
        ordersToSchedule.splice(idx, 1);
      }
    }

    if (daySchedule.work_items.length > 0) {
      days.push(daySchedule);
    }

    currentDate = addDays(currentDate, 1);
  }

  // Orders that couldn't be scheduled
  const unscheduledOrderIds: string[] = [];
  for (const order of ordersToSchedule) {
    unscheduledOrderIds.push(order.order_id);
  }
  // Also add blocked orders
  for (const bid of blockedOrderIds) {
    if (!unscheduledOrderIds.includes(bid)) {
      unscheduledOrderIds.push(bid);
    }
  }

  // Compute summary
  const summary = computeSummary(days, orders, unscheduledOrderIds, rejectedOrderIds, blockedReasons);

  const schedule: ProductionSchedule = {
    generated_at: new Date().toISOString(),
    days,
    unscheduled_order_ids: unscheduledOrderIds,
    rejected_order_ids: rejectedOrderIds,
    config: configOutput,
    is_testing_mode: config.testing_mode,
    schedule_start_date: format(startDate, 'yyyy-MM-dd'),
    summary,
  };

  return schedule;
}

// --- Helper functions ---

function createDaySchedule(date: Date, config: SchedulerConfig): DaySchedule {
  return {
    date: format(date, 'yyyy-MM-dd'),
    work_items: [],
    weather: config.weather_condition,
    overtime_available: config.allow_overtime,
    regular_capacity_used: 0,
    overtime_capacity_used: 0,
    remaining_regular_capacity: config.capacity.aggregate_daily_capacity,
    remaining_overtime_capacity: config.allow_overtime ? config.capacity.overtime_capacity : 0,
  };
}

function sortByPriority(
  orders: Order[],
  config: SchedulerConfig,
  currentDate: Date,
  previousColors: Set<string>
): Order[] {
  return [...orders].sort((a, b) => {
    const priorityA = calculatePriority({ order: a, config, currentDate, previousColors });
    const priorityB = calculatePriority({ order: b, config, currentDate, previousColors });

    if (priorityB !== priorityA) {
      return priorityB - priorityA; // Higher priority first
    }

    // Tie-breaker: order date
    const dateA = parseISO(a.order_date);
    const dateB = parseISO(b.order_date);
    return dateA.getTime() - dateB.getTime();
  });
}

function computeSummary(
  days: DaySchedule[],
  allOrders: Order[],
  unscheduledIds: string[],
  rejectedIds: string[],
  blockedReasons: Map<string, string>
): ScheduleSummary {
  const totalMeters = days.reduce((sum, d) => sum + d.regular_capacity_used + d.overtime_capacity_used, 0);
  const totalOvertimeMeters = days.reduce((sum, d) => sum + d.overtime_capacity_used, 0);
  const totalKomporUses = days.reduce(
    (sum, d) => sum + d.work_items.filter(w => w.uses_kompor).length,
    0
  );

  // Build order lookup
  const orderMap = new Map(allOrders.map(o => [o.order_id, o]));

  // Compute flagged orders
  const flaggedOrders: FlaggedOrder[] = [];
  const processedOrderIds = new Set<string>();

  for (const day of days) {
    for (const work of day.work_items) {
      if (processedOrderIds.has(work.order_id)) continue;
      processedOrderIds.add(work.order_id);

      const order = orderMap.get(work.order_id);
      if (!order) continue;

      const flags: string[] = [];

      // Check if exceeds 10-day target
      const orderDate = parseISO(order.order_date);
      const targetDate = addDays(orderDate, 10);

      // Find completion date for this order
      let completionDate: Date | null = null;
      for (const d of days) {
        for (const w of d.work_items) {
          if (w.order_id === order.order_id) {
            const workDate = parseISO(w.scheduled_date);
            if (!completionDate || workDate > completionDate) {
              completionDate = workDate;
            }
          }
        }
      }

      if (completionDate && completionDate > targetDate) {
        const daysOver = differenceInDays(completionDate, targetDate);
        flags.push(`Exceeds 10-day target by ${daysOver} days`);
      }

      // Check deadline proximity
      const daysUntil = daysUntilDeadline(order, new Date());
      if (daysUntil <= 2 && order.status !== 'completed' && order.status !== 'cancelled') {
        flags.push('Nearing deadline - decision required');
      }

      if (work.uses_overtime) {
        flags.push('Uses overtime');
      }

      if (work.uses_kompor) {
        flags.push('Uses kompor - quality penalty');
      }

      // Check blocking
      if (blockedReasons.has(order.order_id)) {
        flags.push(`Blocked: ${blockedReasons.get(order.order_id)}`);
      }

      if (flags.length > 0) {
        flaggedOrders.push({
          order_id: order.order_id,
          customer_name: order.customer_name,
          whatsapp_number: order.whatsapp_number,
          flags,
          completion_date: completionDate ? format(completionDate, 'yyyy-MM-dd') : null,
          expected_completion: completionDate ? format(completionDate, 'yyyy-MM-dd') : null,
          deadline: order.deadline,
          days_until_deadline: daysUntil,
          total_meters: order.required_meters,
          meters_completed: order.meters_completed,
          percent_complete: order.percent_complete,
          notes: order.notes,
          deadline_decision: order.deadline_decision,
          deadline_decision_notes: order.deadline_decision_notes,
        });
      }
    }
  }

  // Orders needing decision
  let ordersNeedingDecision = 0;
  for (const order of allOrders) {
    const daysUntil = daysUntilDeadline(order, new Date());
    if (
      daysUntil <= 2 &&
      order.deadline_decision === 'none' &&
      order.status !== 'completed' &&
      order.status !== 'cancelled'
    ) {
      ordersNeedingDecision++;
    }
  }

  return {
    total_days: days.length,
    total_meters: totalMeters,
    total_overtime_meters: totalOvertimeMeters,
    total_kompor_uses: totalKomporUses,
    flagged_orders: flaggedOrders,
    orders_needing_decision: ordersNeedingDecision,
    blocked_orders_count: unscheduledIds.length - rejectedIds.length,
    rejected_orders_count: rejectedIds.length,
  };
}
