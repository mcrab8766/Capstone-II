// ============================================
// Batik Scheduler - Core Type Definitions
// All types derived from original Python models
// with fixes for data integrity issues
// ============================================

export type FabricType = 'seragam' | 'jarik';
export const FABRIC_TYPES: FabricType[] = ['seragam', 'jarik'];

export type InkThickness = 'thin' | 'normal' | 'thick';
export const INK_THICKNESSES: InkThickness[] = ['thin', 'normal', 'thick'];

export type WeatherCondition = 'normal' | 'cloudy' | 'rainy';
export const WEATHER_CONDITIONS: WeatherCondition[] = ['normal', 'cloudy', 'rainy'];

export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'rejected' | 'blocked' | 'cancelled' | 'delayed';
export const ORDER_STATUSES: OrderStatus[] = ['pending', 'in_progress', 'completed', 'rejected', 'blocked', 'cancelled', 'delayed'];

export type OrderDecision = 'none' | 'push_production' | 'inform_customer' | 'extend_deadline' | 'cancel_order';
export const ORDER_DECISIONS: OrderDecision[] = ['none', 'push_production', 'inform_customer', 'extend_deadline', 'cancel_order'];

export type IncidentType = 'screen_broken' | 'supplier_delay' | 'equipment_failure' | 'power_outage' | 'weather_severe' | 'staff_shortage' | 'other';
export const INCIDENT_TYPES: IncidentType[] = ['screen_broken', 'supplier_delay', 'equipment_failure', 'power_outage', 'weather_severe', 'staff_shortage', 'other'];

// Color detail - represents a single color in an order
export interface ColorDetail {
  name: string;
  base_color: string;
  is_white_base: boolean;
  is_light_variant: boolean;
  mix_amount: number;
  darkness_score: number; // 1-5 (1=very light, 5=very dark)
  ink_thickness?: InkThickness | null;
  // Extra fields for UI color picker
  hex?: string;
  rgb?: [number, number, number];
}

// Production incident
export interface Incident {
  incident_id: string;
  incident_type: IncidentType;
  description: string;
  affected_fabric_types: FabricType[];
  affected_color_bases: string[];
  start_date: string; // ISO date string
  expected_resolution: string | null; // ISO date string
  is_resolved: boolean;
  resolution_notes: string;
  next_steps: string;
}

// Order - the core entity
export interface Order {
  order_id: string;
  order_date: string; // ISO date string
  customer_name: string;
  contact_person: string;
  whatsapp_number: string;
  fabric_type: FabricType;
  required_meters: number;
  meters_completed: number;
  percent_complete: number;
  num_colors: number;
  colors: ColorDetail[];
  ink_thickness: InkThickness;
  deadline: string; // ISO date string
  is_urgent: boolean;
  weather_sensitive: boolean;
  notes: string;
  status: OrderStatus;
  will_block: boolean;
  likely_blocking: boolean;
  completed_date: string | null;
  expected_completion_date: string | null;
  blocking_incidents: string[]; // incident IDs
  blocking_reason: string;
  deadline_decision: OrderDecision;
  deadline_decision_date: string | null;
  deadline_decision_notes: string;
  new_deadline: string | null; // ISO date string
}

// Scheduled work item
export interface ScheduledWork {
  order_id: string; // reference only, not the full order
  scheduled_date: string; // ISO date string
  meters_assigned: number;
  uses_overtime: boolean;
  uses_kompor: boolean;
  estimated_hours: number;
  sequence_order: number;
}

// Day schedule
export interface DaySchedule {
  date: string; // ISO date string (date only)
  work_items: ScheduledWork[];
  weather: WeatherCondition;
  overtime_available: boolean;
  regular_capacity_used: number;
  overtime_capacity_used: number;
  remaining_regular_capacity: number;
  remaining_overtime_capacity: number;
}

// Production schedule - output of scheduler
export interface ProductionSchedule {
  generated_at: string; // ISO date string
  days: DaySchedule[];
  unscheduled_order_ids: string[];
  rejected_order_ids: string[];
  config: SchedulerConfigOutput;
  is_testing_mode: boolean;
  schedule_start_date: string | null;
  summary: ScheduleSummary;
}

export interface SchedulerConfigOutput {
  algorithm: string;
  allow_overtime: boolean;
  weather: WeatherCondition;
  testing_mode: boolean;
}

export interface ScheduleSummary {
  total_days: number;
  total_meters: number;
  total_overtime_meters: number;
  total_kompor_uses: number;
  flagged_orders: FlaggedOrder[];
  orders_needing_decision: number;
  blocked_orders_count: number;
  rejected_orders_count: number;
}

export interface FlaggedOrder {
  order_id: string;
  customer_name: string;
  whatsapp_number: string;
  flags: string[];
  completion_date: string | null;
  expected_completion: string | null;
  deadline: string | null;
  days_until_deadline: number;
  total_meters: number;
  meters_completed: number;
  percent_complete: number;
  notes: string;
  deadline_decision: OrderDecision;
  deadline_decision_notes: string;
}

// Capacity config
export interface CapacityConfig {
  aggregate_daily_capacity: number; // 3600m default
  overtime_capacity: number; // 800m default
  overtime_min_capacity: number;
  working_days_per_week: number;
  regular_hours_per_day: number;
  overtime_hours_per_day: number;
}

// Scheduler config input
export interface SchedulerConfig {
  capacity: CapacityConfig;
  weather_condition: WeatherCondition;
  use_weather_api: boolean;
  weather_api_key: string;
  weather_api_endpoint: string;
  production_location: string;
  allow_overtime: boolean;
  allow_kompor: boolean;
  overtime_penalty_weight: number;
  kompor_penalty_weight: number;
  deadline_weight: number;
  urgent_weight: number;
  color_mix_weight: number;
  num_colors_weight: number;
  size_weight: number;
  blocking_weight: number;
  darkness_weight: number;
  darkness_threshold: number;
  max_scheduling_horizon: number;
  use_cpsat_solver: boolean;
  solver_time_limit: number;
  testing_mode: boolean;
  auto_persist: boolean;
}

// App settings
export interface AppSettings {
  weather_condition: WeatherCondition;
  allow_overtime: boolean;
  allow_kompor: boolean;
  testing_mode: boolean;
  use_cpsat_solver: boolean;
  weather_api_key: string;
  production_location: string;
}

// Toast notification
export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

// Default configs
export const DEFAULT_CAPACITY_CONFIG: CapacityConfig = {
  aggregate_daily_capacity: 3600,
  overtime_capacity: 800,
  overtime_min_capacity: 400,
  working_days_per_week: 6,
  regular_hours_per_day: 8,
  overtime_hours_per_day: 4,
};

export const DEFAULT_SCHEDULER_CONFIG: SchedulerConfig = {
  capacity: { ...DEFAULT_CAPACITY_CONFIG },
  weather_condition: 'normal',
  use_weather_api: false,
  weather_api_key: '',
  weather_api_endpoint: '',
  production_location: 'Surakarta',
  allow_overtime: true,
  allow_kompor: true,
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
  testing_mode: false,
  auto_persist: true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  weather_condition: 'normal',
  allow_overtime: true,
  allow_kompor: true,
  testing_mode: false,
  use_cpsat_solver: false,
  weather_api_key: '',
  production_location: 'Surakarta',
};
