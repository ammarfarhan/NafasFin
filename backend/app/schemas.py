"""Pydantic schemas for NafasFin API."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

BillingCycle = Literal[
    "monthly", "bimonthly", "quarterly", "semiannual", "yearly"
]
ExpenseSource = Literal["manual", "ocr"]
CategoryKind = Literal["expense", "subscription"]


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    kind: CategoryKind = "expense"
    color: str = Field(default="#5156be", min_length=4, max_length=20)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    color: str | None = Field(default=None, min_length=4, max_length=20)


class CategoryOut(BaseModel):
    id: int
    name: str
    kind: CategoryKind
    color: str
    created_at: str


class AiConfigIn(BaseModel):
    provider: str = Field(default="openai", min_length=1, max_length=40)
    base_url: str = Field(default="https://api.openai.com/v1", min_length=1, max_length=300)
    model: str = Field(default="gpt-4o-mini", min_length=1, max_length=120)
    api_key: str | None = Field(default=None, max_length=500)
    clear_api_key: bool = False


class AiConfigOut(BaseModel):
    provider: str
    base_url: str
    model: str
    has_api_key: bool
    api_key_masked: str
    updated_at: str


class AiAnalyzeRequest(BaseModel):
    focus: str = Field(default="general", max_length=300)


class AiInsightOut(BaseModel):
    headline: str
    summary: str
    findings: list[str]
    recommendations: list[str]
    model_used: str
    generated_at: str


class ReceiptItem(BaseModel):
    name: str
    price: int = Field(ge=0)


class ExpenseCreate(BaseModel):
    merchant: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0)
    category: str = Field(min_length=1, max_length=60)
    expense_date: date
    notes: str = Field(default="", max_length=500)
    items: list[ReceiptItem] = Field(default_factory=list)
    source: ExpenseSource = "manual"


class ExpenseUpdate(BaseModel):
    merchant: str | None = Field(default=None, min_length=1, max_length=120)
    amount: int | None = Field(default=None, gt=0)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    expense_date: date | None = None
    notes: str | None = Field(default=None, max_length=500)
    items: list[ReceiptItem] | None = None


class ExpenseOut(BaseModel):
    id: int
    merchant: str
    amount: int
    category: str
    expense_date: str
    notes: str
    items: list[ReceiptItem]
    source: str
    created_at: str


class SubscriptionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=60)
    cost: int = Field(gt=0)
    billing_cycle: BillingCycle
    next_due_date: date
    active: bool = True
    notes: str = Field(default="", max_length=500)


class SubscriptionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    cost: int | None = Field(default=None, gt=0)
    billing_cycle: BillingCycle | None = None
    next_due_date: date | None = None
    active: bool | None = None
    notes: str | None = Field(default=None, max_length=500)


class SubscriptionOut(BaseModel):
    id: int
    name: str
    category: str
    cost: int
    billing_cycle: BillingCycle
    next_due_date: str
    days_until_due: int
    annual_cost: int
    monthly_equivalent: int
    active: bool
    notes: str
    created_at: str


class SubscriptionSummary(BaseModel):
    active_count: int
    total_count: int
    monthly_equivalent_total: int
    annual_total: int
    due_soon_count: int
    items: list[SubscriptionOut]


class BudgetSettingsIn(BaseModel):
    monthly_budget: int = Field(gt=0)
    daily_budget: int = Field(gt=0)


class BudgetSettingsOut(BaseModel):
    monthly_budget: int
    daily_budget: int
    updated_at: str


class CategoryTotal(BaseModel):
    category: str
    total: int
    percentage: float


class DailySpendPoint(BaseModel):
    date: str
    label: str
    total: int


class DashboardSummary(BaseModel):
    monthly_budget: int
    daily_budget: int
    spent_today: int
    spent_this_month: int
    remaining_today: int
    remaining_month: int
    month_usage_percent: float
    today_usage_percent: float
    budget_health: Literal["lega", "waspada", "sesak"]
    active_subscriptions_count: int
    monthly_subscription_total: int
    annual_subscription_total: int
    upcoming_subscriptions: list[SubscriptionOut]
    category_breakdown: list[CategoryTotal]
    daily_trend: list[DailySpendPoint]
    recent_expenses: list[ExpenseOut]


class OcrExtractResponse(BaseModel):
    merchant: str
    amount: int
    expense_date: str
    category: str
    notes: str
    items: list[ReceiptItem]
    raw_text: str
    engine_used: str
    privacy_notice: str
