export type BillingCycle =
  | "monthly"
  | "bimonthly"
  | "quarterly"
  | "semiannual"
  | "yearly";
export type ExpenseSource = "manual" | "ocr";
export type BudgetHealth = "lega" | "waspada" | "sesak";
export type CategoryKind = "expense" | "subscription";

export interface CategoryItem {
  id: number;
  name: string;
  kind: CategoryKind;
  color: string;
  created_at: string;
}

export interface CategoryCreatePayload {
  name: string;
  kind: CategoryKind;
  color: string;
}

export interface ReceiptItem {
  name: string;
  price: number;
}

export interface Expense {
  id: number;
  merchant: string;
  amount: number;
  category: string;
  expense_date: string;
  notes: string;
  items: ReceiptItem[];
  source: ExpenseSource;
  created_at: string;
}

export interface ExpenseCreatePayload {
  merchant: string;
  amount: number;
  category: string;
  expense_date: string;
  notes: string;
  items: ReceiptItem[];
  source: ExpenseSource;
}

export interface Subscription {
  id: number;
  name: string;
  category: string;
  cost: number;
  billing_cycle: BillingCycle;
  next_due_date: string;
  days_until_due: number;
  annual_cost: number;
  monthly_equivalent: number;
  active: boolean;
  notes: string;
  created_at: string;
}

export interface SubscriptionCreatePayload {
  name: string;
  category: string;
  cost: number;
  billing_cycle: BillingCycle;
  next_due_date: string;
  active: boolean;
  notes: string;
}

export interface SubscriptionSummary {
  active_count: number;
  total_count: number;
  monthly_equivalent_total: number;
  annual_total: number;
  due_soon_count: number;
  items: Subscription[];
}

export interface CategoryTotal {
  category: string;
  total: number;
  percentage: number;
}

export interface DailySpendPoint {
  date: string;
  label: string;
  total: number;
}

export interface DashboardSummary {
  monthly_budget: number;
  daily_budget: number;
  spent_today: number;
  spent_this_month: number;
  remaining_today: number;
  remaining_month: number;
  month_usage_percent: number;
  today_usage_percent: number;
  budget_health: BudgetHealth;
  active_subscriptions_count: number;
  monthly_subscription_total: number;
  annual_subscription_total: number;
  upcoming_subscriptions: Subscription[];
  category_breakdown: CategoryTotal[];
  daily_trend: DailySpendPoint[];
  recent_expenses: Expense[];
}

export interface OcrExtractResponse {
  merchant: string;
  amount: number;
  expense_date: string;
  category: string;
  notes: string;
  items: ReceiptItem[];
  raw_text: string;
  engine_used: string;
  privacy_notice: string;
}

export interface AiConfig {
  provider: string;
  base_url: string;
  model: string;
  has_api_key: boolean;
  api_key_masked: string;
  updated_at: string;
}

export interface AiConfigUpdatePayload {
  provider: string;
  base_url: string;
  model: string;
  api_key?: string;
  clear_api_key?: boolean;
}

export interface AiInsight {
  headline: string;
  summary: string;
  findings: string[];
  recommendations: string[];
  model_used: string;
  generated_at: string;
}
