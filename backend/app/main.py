"""FastAPI application for NafasFin."""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from datetime import date, timedelta

from fastapi import Depends, FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .auth import get_current_user_id
from .database import ensure_default_categories, get_connection, init_db, reset_to_seed_data
from .ocr_service import extract_receipt_from_bytes, generate_sample_receipt_png
from .schemas import (
    BudgetSettingsIn,
    BudgetSettingsOut,
    CategoryCreate,
    CategoryKind,
    CategoryOut,
    CategoryTotal,
    CategoryUpdate,
    DailySpendPoint,
    DashboardSummary,
    ExpenseCreate,
    ExpenseOut,
    ExpenseUpdate,
    OcrExtractResponse,
    ReceiptItem,
    SubscriptionCreate,
    SubscriptionOut,
    SubscriptionSummary,
    SubscriptionUpdate,
)

MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # 8 MB


@asynccontextmanager
async def lifespan(_: FastAPI):
    seed = os.getenv("NAFASFIN_SEED_DEMO", "1") == "1"
    init_db(seed_if_empty=seed)
    yield


app = FastAPI(
    title="NafasFin API",
    description="Backend API untuk NafasFin - Sistem Kesadaran Finansial Pribadi",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _row_to_expense(row) -> ExpenseOut:
    try:
        items_raw = json.loads(row["items_json"] or "[]")
        items = [ReceiptItem(**item) for item in items_raw]
    except Exception:
        items = []
    return ExpenseOut(
        id=row["id"],
        merchant=row["merchant"],
        amount=row["amount"],
        category=row["category"],
        expense_date=row["expense_date"],
        notes=row["notes"],
        items=items,
        source=row["source"],
        created_at=row["created_at"],
    )


CYCLE_ANNUAL_MULTIPLIER: dict[str, int] = {
    "monthly": 12,
    "bimonthly": 6,
    "quarterly": 4,
    "semiannual": 2,
    "yearly": 1,
}


def _compute_annual_and_monthly(cost: int, cycle: str) -> tuple[int, int]:
    multiplier = CYCLE_ANNUAL_MULTIPLIER.get(cycle, 12)
    annual = cost * multiplier
    monthly = cost if cycle == "monthly" else round(annual / 12)
    return annual, monthly


def _row_to_subscription(row) -> SubscriptionOut:
    due = date.fromisoformat(row["next_due_date"])
    days_until_due = (due - date.today()).days
    annual_cost, monthly_eq = _compute_annual_and_monthly(row["cost"], row["billing_cycle"])
    return SubscriptionOut(
        id=row["id"],
        name=row["name"],
        category=row["category"],
        cost=row["cost"],
        billing_cycle=row["billing_cycle"],
        next_due_date=row["next_due_date"],
        days_until_due=days_until_due,
        annual_cost=annual_cost,
        monthly_equivalent=monthly_eq,
        active=bool(row["active"]),
        notes=row["notes"],
        created_at=row["created_at"],
    )


def _get_or_create_settings(conn, user_id: str):
    row = conn.execute(
        "SELECT monthly_budget, daily_budget, updated_at FROM user_settings WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    if row is None:
        conn.execute("INSERT INTO user_settings (user_id) VALUES (?)", (user_id,))
        row = conn.execute(
            "SELECT monthly_budget, daily_budget, updated_at FROM user_settings WHERE user_id = ?",
            (user_id,),
        ).fetchone()
    return row


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "NafasFin API"}


@app.get("/api/settings", response_model=BudgetSettingsOut)
def get_settings(user_id: str = Depends(get_current_user_id)) -> BudgetSettingsOut:
    with get_connection() as conn:
        row = _get_or_create_settings(conn, user_id)
    return BudgetSettingsOut(**dict(row))


@app.put("/api/settings", response_model=BudgetSettingsOut)
def update_settings(
    payload: BudgetSettingsIn, user_id: str = Depends(get_current_user_id)
) -> BudgetSettingsOut:
    with get_connection() as conn:
        _get_or_create_settings(conn, user_id)
        conn.execute(
            """
            UPDATE user_settings
            SET monthly_budget = ?, daily_budget = ?, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (payload.monthly_budget, payload.daily_budget, user_id),
        )
        row = _get_or_create_settings(conn, user_id)
    return BudgetSettingsOut(**dict(row))


@app.get("/api/dashboard", response_model=DashboardSummary)
def get_dashboard_summary(user_id: str = Depends(get_current_user_id)) -> DashboardSummary:
    today = date.today()
    month_prefix = today.strftime("%Y-%m")

    with get_connection() as conn:
        settings = _get_or_create_settings(conn, user_id)
        monthly_budget = settings["monthly_budget"]
        daily_budget = settings["daily_budget"]

        expense_rows = conn.execute(
            "SELECT * FROM expenses WHERE user_id = ? ORDER BY expense_date DESC, id DESC",
            (user_id,),
        ).fetchall()
        sub_rows = conn.execute(
            "SELECT * FROM subscriptions WHERE user_id = ? ORDER BY active DESC, next_due_date ASC, id DESC",
            (user_id,),
        ).fetchall()

    expenses = [_row_to_expense(r) for r in expense_rows]
    subscriptions = [_row_to_subscription(r) for r in sub_rows]

    today_str = today.isoformat()
    spent_today = sum(e.amount for e in expenses if e.expense_date == today_str)
    spent_this_month = sum(e.amount for e in expenses if e.expense_date.startswith(month_prefix))

    remaining_today = daily_budget - spent_today
    remaining_month = monthly_budget - spent_this_month

    month_usage_percent = round((spent_this_month / monthly_budget) * 100, 1) if monthly_budget > 0 else 0.0
    today_usage_percent = round((spent_today / daily_budget) * 100, 1) if daily_budget > 0 else 0.0

    if month_usage_percent >= 90 or today_usage_percent >= 100:
        budget_health = "sesak"
    elif month_usage_percent >= 70 or today_usage_percent >= 75:
        budget_health = "waspada"
    else:
        budget_health = "lega"

    active_subs = [s for s in subscriptions if s.active]
    monthly_subscription_total = sum(s.monthly_equivalent for s in active_subs)
    annual_subscription_total = sum(s.annual_cost for s in active_subs)
    upcoming_subscriptions = [s for s in active_subs if s.days_until_due <= 7][:5]

    cat_totals: dict[str, int] = {}
    month_expenses = [e for e in expenses if e.expense_date.startswith(month_prefix)]
    for exp in month_expenses:
        cat_totals[exp.category] = cat_totals.get(exp.category, 0) + exp.amount

    breakdown = [
        CategoryTotal(
            category=cat,
            total=total,
            percentage=round((total / spent_this_month) * 100, 1) if spent_this_month > 0 else 0.0,
        )
        for cat, total in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    ]

    daily_trend: list[DailySpendPoint] = []
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        day_iso = day.isoformat()
        day_total = sum(e.amount for e in expenses if e.expense_date == day_iso)
        daily_trend.append(
            DailySpendPoint(
                date=day_iso,
                label=day.strftime("%d %b"),
                total=day_total,
            )
        )

    return DashboardSummary(
        monthly_budget=monthly_budget,
        daily_budget=daily_budget,
        spent_today=spent_today,
        spent_this_month=spent_this_month,
        remaining_today=remaining_today,
        remaining_month=remaining_month,
        month_usage_percent=month_usage_percent,
        today_usage_percent=today_usage_percent,
        budget_health=budget_health,
        active_subscriptions_count=len(active_subs),
        monthly_subscription_total=monthly_subscription_total,
        annual_subscription_total=annual_subscription_total,
        upcoming_subscriptions=upcoming_subscriptions,
        category_breakdown=breakdown,
        daily_trend=daily_trend,
        recent_expenses=expenses[:8],
    )


@app.get("/api/expenses", response_model=list[ExpenseOut])
def list_expenses(
    category: str | None = None,
    search: str | None = None,
    user_id: str = Depends(get_current_user_id),
) -> list[ExpenseOut]:
    query = "SELECT * FROM expenses WHERE user_id = ?"
    params: list[str] = [user_id]
    if category and category != "Semua":
        query += " AND category = ?"
        params.append(category)
    if search:
        query += " AND (LOWER(merchant) LIKE ? OR LOWER(notes) LIKE ?)"
        term = f"%{search.lower()}%"
        params.extend([term, term])
    query += " ORDER BY expense_date DESC, id DESC"

    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [_row_to_expense(r) for r in rows]


@app.post("/api/expenses", response_model=ExpenseOut, status_code=201)
def create_expense(payload: ExpenseCreate, user_id: str = Depends(get_current_user_id)) -> ExpenseOut:
    items_json = json.dumps([item.model_dump() for item in payload.items])
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO expenses (user_id, merchant, amount, category, expense_date, notes, items_json, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                payload.merchant.strip(),
                payload.amount,
                payload.category.strip(),
                payload.expense_date.isoformat(),
                payload.notes.strip(),
                items_json,
                payload.source,
            ),
        )
        row = conn.execute(
            "SELECT * FROM expenses WHERE id = ? AND user_id = ?", (cursor.lastrowid, user_id)
        ).fetchone()
    return _row_to_expense(row)


@app.put("/api/expenses/{expense_id}", response_model=ExpenseOut)
def update_expense(
    expense_id: int, payload: ExpenseUpdate, user_id: str = Depends(get_current_user_id)
) -> ExpenseOut:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM expenses WHERE id = ? AND user_id = ?", (expense_id, user_id)
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

        merchant = payload.merchant.strip() if payload.merchant is not None else existing["merchant"]
        amount = payload.amount if payload.amount is not None else existing["amount"]
        category = payload.category.strip() if payload.category is not None else existing["category"]
        expense_date = payload.expense_date.isoformat() if payload.expense_date is not None else existing["expense_date"]
        notes = payload.notes.strip() if payload.notes is not None else existing["notes"]
        items_json = (
            json.dumps([item.model_dump() for item in payload.items])
            if payload.items is not None
            else existing["items_json"]
        )

        conn.execute(
            """
            UPDATE expenses
            SET merchant = ?, amount = ?, category = ?, expense_date = ?, notes = ?, items_json = ?
            WHERE id = ? AND user_id = ?
            """,
            (merchant, amount, category, expense_date, notes, items_json, expense_id, user_id),
        )
        row = conn.execute(
            "SELECT * FROM expenses WHERE id = ? AND user_id = ?", (expense_id, user_id)
        ).fetchone()
    return _row_to_expense(row)


@app.delete("/api/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: int, user_id: str = Depends(get_current_user_id)) -> Response:
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM expenses WHERE id = ? AND user_id = ?", (expense_id, user_id)
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    return Response(status_code=204)


@app.get("/api/subscriptions", response_model=SubscriptionSummary)
def list_subscriptions(user_id: str = Depends(get_current_user_id)) -> SubscriptionSummary:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM subscriptions WHERE user_id = ? ORDER BY active DESC, next_due_date ASC, id DESC",
            (user_id,),
        ).fetchall()
    items = [_row_to_subscription(r) for r in rows]
    active_items = [item for item in items if item.active]
    return SubscriptionSummary(
        active_count=len(active_items),
        total_count=len(items),
        monthly_equivalent_total=sum(item.monthly_equivalent for item in active_items),
        annual_total=sum(item.annual_cost for item in active_items),
        due_soon_count=sum(1 for item in active_items if item.days_until_due <= 7),
        items=items,
    )


@app.post("/api/subscriptions", response_model=SubscriptionOut, status_code=201)
def create_subscription(
    payload: SubscriptionCreate, user_id: str = Depends(get_current_user_id)
) -> SubscriptionOut:
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO subscriptions (user_id, name, category, cost, billing_cycle, next_due_date, active, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                payload.name.strip(),
                payload.category.strip(),
                payload.cost,
                payload.billing_cycle,
                payload.next_due_date.isoformat(),
                1 if payload.active else 0,
                payload.notes.strip(),
            ),
        )
        row = conn.execute(
            "SELECT * FROM subscriptions WHERE id = ? AND user_id = ?", (cursor.lastrowid, user_id)
        ).fetchone()
    return _row_to_subscription(row)


@app.put("/api/subscriptions/{sub_id}", response_model=SubscriptionOut)
def update_subscription(
    sub_id: int, payload: SubscriptionUpdate, user_id: str = Depends(get_current_user_id)
) -> SubscriptionOut:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM subscriptions WHERE id = ? AND user_id = ?", (sub_id, user_id)
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Langganan tidak ditemukan")

        name = payload.name.strip() if payload.name is not None else existing["name"]
        category = payload.category.strip() if payload.category is not None else existing["category"]
        cost = payload.cost if payload.cost is not None else existing["cost"]
        billing_cycle = payload.billing_cycle if payload.billing_cycle is not None else existing["billing_cycle"]
        next_due_date = payload.next_due_date.isoformat() if payload.next_due_date is not None else existing["next_due_date"]
        active = int(payload.active) if payload.active is not None else existing["active"]
        notes = payload.notes.strip() if payload.notes is not None else existing["notes"]

        conn.execute(
            """
            UPDATE subscriptions
            SET name = ?, category = ?, cost = ?, billing_cycle = ?, next_due_date = ?, active = ?, notes = ?
            WHERE id = ? AND user_id = ?
            """,
            (name, category, cost, billing_cycle, next_due_date, active, notes, sub_id, user_id),
        )
        row = conn.execute(
            "SELECT * FROM subscriptions WHERE id = ? AND user_id = ?", (sub_id, user_id)
        ).fetchone()
    return _row_to_subscription(row)


@app.delete("/api/subscriptions/{sub_id}", status_code=204)
def delete_subscription(sub_id: int, user_id: str = Depends(get_current_user_id)) -> Response:
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM subscriptions WHERE id = ? AND user_id = ?", (sub_id, user_id)
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Langganan tidak ditemukan")
    return Response(status_code=204)


@app.post("/api/receipts/scan", response_model=OcrExtractResponse)
async def scan_receipt(
    file: UploadFile = File(...), _user_id: str = Depends(get_current_user_id)
) -> OcrExtractResponse:
    """Process receipt upload in-memory via OCR without storing image to disk or database."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File harus berupa gambar struk (PNG, JPG, WEBP).")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="File struk kosong.")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Ukuran file maksimal 8 MB.")

    try:
        return extract_receipt_from_bytes(contents, filename=file.filename or "struk.png")
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Gagal membaca gambar struk: {exc}") from exc


@app.get("/api/receipts/sample")
def get_sample_receipt(_user_id: str = Depends(get_current_user_id)) -> Response:
    """Generate a sample Indonesian receipt PNG on the fly for OCR testing."""
    png_bytes = generate_sample_receipt_png()
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Content-Disposition": 'inline; filename="contoh-struk-nafasfin.png"'},
    )


@app.post("/api/demo/reset", response_model=DashboardSummary)
def reset_demo_data(user_id: str = Depends(get_current_user_id)) -> DashboardSummary:
    """Restore simulation dataset for the current user only."""
    reset_to_seed_data(user_id)
    return get_dashboard_summary(user_id)


@app.get("/api/categories", response_model=list[CategoryOut])
def list_categories(
    kind: CategoryKind | None = None,
    user_id: str = Depends(get_current_user_id),
) -> list[CategoryOut]:
    with get_connection() as conn:
        ensure_default_categories(conn, user_id)
        if kind:
            rows = conn.execute(
                "SELECT id, name, kind, color, created_at FROM categories WHERE user_id = ? AND kind = ? ORDER BY id ASC",
                (user_id, kind),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, name, kind, color, created_at FROM categories WHERE user_id = ? ORDER BY kind ASC, id ASC",
                (user_id,),
            ).fetchall()
    return [CategoryOut(**dict(r)) for r in rows]


@app.post("/api/categories", response_model=CategoryOut, status_code=201)
def create_category(
    payload: CategoryCreate,
    user_id: str = Depends(get_current_user_id),
) -> CategoryOut:
    name = payload.name.strip()
    color = payload.color.strip()
    with get_connection() as conn:
        ensure_default_categories(conn, user_id)
        dup = conn.execute(
            "SELECT id FROM categories WHERE user_id = ? AND kind = ? AND LOWER(name) = LOWER(?)",
            (user_id, payload.kind, name),
        ).fetchone()
        if dup is not None:
            raise HTTPException(status_code=409, detail="Category already exists.")
        cursor = conn.execute(
            "INSERT INTO categories (user_id, name, kind, color) VALUES (?, ?, ?, ?)",
            (user_id, name, payload.kind, color),
        )
        row = conn.execute(
            "SELECT id, name, kind, color, created_at FROM categories WHERE id = ? AND user_id = ?",
            (cursor.lastrowid, user_id),
        ).fetchone()
    return CategoryOut(**dict(row))


@app.put("/api/categories/{cat_id}", response_model=CategoryOut)
def update_category(
    cat_id: int,
    payload: CategoryUpdate,
    user_id: str = Depends(get_current_user_id),
) -> CategoryOut:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM categories WHERE id = ? AND user_id = ?",
            (cat_id, user_id),
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Category not found.")

        new_name = payload.name.strip() if payload.name is not None else existing["name"]
        new_color = payload.color.strip() if payload.color is not None else existing["color"]
        if new_name.lower() != existing["name"].lower():
            dup = conn.execute(
                "SELECT id FROM categories WHERE user_id = ? AND kind = ? AND LOWER(name) = LOWER(?) AND id != ?",
                (user_id, existing["kind"], new_name, cat_id),
            ).fetchone()
            if dup is not None:
                raise HTTPException(status_code=409, detail="Category name already exists.")

        conn.execute(
            "UPDATE categories SET name = ?, color = ? WHERE id = ? AND user_id = ?",
            (new_name, new_color, cat_id, user_id),
        )
        if new_name != existing["name"]:
            target_table = "expenses" if existing["kind"] == "expense" else "subscriptions"
            conn.execute(
                f"UPDATE {target_table} SET category = ? WHERE user_id = ? AND category = ?",
                (new_name, user_id, existing["name"]),
            )

        row = conn.execute(
            "SELECT id, name, kind, color, created_at FROM categories WHERE id = ? AND user_id = ?",
            (cat_id, user_id),
        ).fetchone()
    return CategoryOut(**dict(row))


@app.delete("/api/categories/{cat_id}", status_code=204)
def delete_category(
    cat_id: int,
    user_id: str = Depends(get_current_user_id),
) -> Response:
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM categories WHERE id = ? AND user_id = ?",
            (cat_id, user_id),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Category not found.")
    return Response(status_code=204)
