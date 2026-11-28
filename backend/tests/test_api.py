"""Automated tests matching Proposal Section H (Rencana Pengujian Sederhana)."""

from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
import sqlite3

from fastapi.testclient import TestClient
import pytest

from app.database import init_db
from app.main import app
from app.ocr_service import generate_sample_receipt_png, parse_receipt_text


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_nafasfin.db"
    monkeypatch.setenv("NAFASFIN_DB_PATH", str(db_file))
    monkeypatch.setenv("NAFASFIN_SEED_DEMO", "0")
    init_db(seed_if_empty=False)
    with TestClient(app) as test_client:
        yield test_client


def test_scenario_1_expense_and_dashboard_update(client: TestClient):
    """Scenario 1: Input daily expense updates dashboard total & remaining budget."""
    before = client.get("/api/dashboard").json()
    assert before["spent_today"] == 0
    assert before["remaining_today"] == before["daily_budget"]

    resp = client.post(
        "/api/expenses",
        json={
            "merchant": "Warteg Nusantara",
            "amount": 35000,
            "category": "Makan & Minum",
            "expense_date": date.today().isoformat(),
            "notes": "Makan siang uji skenario 1",
            "source": "manual",
        },
    )
    assert resp.status_code == 201
    created = resp.json()
    assert created["merchant"] == "Warteg Nusantara"
    assert created["amount"] == 35000

    after = client.get("/api/dashboard").json()
    assert after["spent_today"] == 35000
    assert after["spent_this_month"] == 35000
    assert after["remaining_today"] == before["daily_budget"] - 35000
    assert after["remaining_month"] == before["monthly_budget"] - 35000


def test_scenario_2_subscription_manager_annual_calculator(client: TestClient):
    """Scenario 2: Active subscriptions with due date & annual cost accumulation."""
    due_soon = (date.today() + timedelta(days=4)).isoformat()
    due_later = (date.today() + timedelta(days=30)).isoformat()

    r1 = client.post(
        "/api/subscriptions",
        json={
            "name": "Spotify Student",
            "category": "Musik & Hiburan",
            "cost": 27500,
            "billing_cycle": "monthly",
            "next_due_date": due_soon,
            "active": True,
            "notes": "Langganan bulanan",
        },
    )
    assert r1.status_code == 201

    r2 = client.post(
        "/api/subscriptions",
        json={
            "name": "Domain Portfolio",
            "category": "Cloud & Produktivitas",
            "cost": 120000,
            "billing_cycle": "yearly",
            "next_due_date": due_later,
            "active": True,
            "notes": "Langganan tahunan",
        },
    )
    assert r2.status_code == 201

    summary = client.get("/api/subscriptions").json()
    assert summary["active_count"] == 2
    assert summary["due_soon_count"] == 1
    # 27.500 * 12 + 120.000 = 330.000 + 120.000 = 450.000
    assert summary["annual_total"] == 450000


def test_scenario_3_receipt_scanner_ocr_and_privacy(client: TestClient, tmp_path: Path):
    """Scenario 3: Receipt upload extracts editable fields and never stores receipt image in DB."""
    sample_png = generate_sample_receipt_png()
    resp = client.post(
        "/api/receipts/scan",
        files={"file": ("struk-kopi.png", sample_png, "image/png")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "merchant" in data
    assert "amount" in data
    assert "tidak disimpan" in data["privacy_notice"].lower()

    # Verify receipt parser directly on sample Indonesian receipt text
    parsed = parse_receipt_text(
        "INDOMARET KEMANGGISAN\n"
        "ROTI TAWAR        18.000\n"
        "SUSU UHT          12.500\n"
        "TOTAL BAYAR   Rp  30.500\n"
    )
    assert parsed["merchant"] == "INDOMARET KEMANGGISAN"
    assert parsed["amount"] == 30500
    assert len(parsed["items"]) == 2

    # Ensure database has no receipt blob/image columns
    db_file = tmp_path / "test_nafasfin.db"
    conn = sqlite3.connect(str(db_file))
    tables = [row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    conn.close()
    assert "receipt_images" not in tables
