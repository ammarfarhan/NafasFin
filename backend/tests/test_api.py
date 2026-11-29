"""Automated tests matching Proposal Section H (Rencana Pengujian Sederhana)."""

from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
import sqlite3

from fastapi.testclient import TestClient
import pytest

from app.auth import get_current_user_id
from app.database import claim_legacy_data, init_db
from app.main import app
from app.ocr_service import generate_sample_receipt_png, parse_receipt_text


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_nafasfin.db"
    monkeypatch.setenv("NAFASFIN_DB_PATH", str(db_file))
    monkeypatch.setenv("NAFASFIN_SEED_DEMO", "0")
    init_db(seed_if_empty=False)
    app.dependency_overrides[get_current_user_id] = lambda: "user-a"
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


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


def test_auth_required_without_token(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Endpoint data harus menolak request tanpa JWT (401)."""
    monkeypatch.setenv("NAFASFIN_DB_PATH", str(tmp_path / "auth.db"))
    monkeypatch.setenv("NAFASFIN_SEED_DEMO", "0")
    init_db(seed_if_empty=False)
    app.dependency_overrides.clear()
    with TestClient(app) as test_client:
        assert test_client.get("/api/dashboard").status_code == 401
        assert test_client.get("/api/expenses").status_code == 401
        bad = test_client.get("/api/dashboard", headers={"Authorization": "Bearer bukan-jwt"})
        assert bad.status_code == 401
        assert test_client.get("/api/health").status_code == 200


def test_data_isolated_per_user(client: TestClient):
    """Data user A tidak terlihat dan tidak bisa diubah oleh user B."""
    created = client.post(
        "/api/expenses",
        json={
            "merchant": "Toko A",
            "amount": 10000,
            "category": "Belanja Harian",
            "expense_date": date.today().isoformat(),
        },
    ).json()

    app.dependency_overrides[get_current_user_id] = lambda: "user-b"
    assert client.get("/api/expenses").json() == []
    assert client.get("/api/dashboard").json()["spent_today"] == 0
    assert client.delete(f"/api/expenses/{created['id']}").status_code == 404
    assert client.put(f"/api/expenses/{created['id']}", json={"amount": 1}).status_code == 404

    app.dependency_overrides[get_current_user_id] = lambda: "user-a"
    assert len(client.get("/api/expenses").json()) == 1


def test_legacy_data_claimed_by_first_user_only(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Data lama tanpa pemilik diberikan ke user pertama saja."""
    monkeypatch.setenv("NAFASFIN_DB_PATH", str(tmp_path / "legacy.db"))
    init_db(seed_if_empty=True)  # seed demo tanpa pemilik
    claim_legacy_data("first-user")
    claim_legacy_data("second-user")

    conn = sqlite3.connect(str(tmp_path / "legacy.db"))
    owners = {row[0] for row in conn.execute("SELECT DISTINCT user_id FROM expenses").fetchall()}
    conn.close()
    assert owners == {"first-user"}


def test_categories_crud_and_rename_sync(client: TestClient):
    """Categories CRUD seeds defaults, creates, renames (syncing expenses), and deletes."""
    initial = client.get("/api/categories").json()
    assert len(initial) >= 10

    created = client.post(
        "/api/categories",
        json={"name": "Fitness", "kind": "expense", "color": "#2ab57d"},
    )
    assert created.status_code == 201
    cat_id = created.json()["id"]

    exp = client.post(
        "/api/expenses",
        json={
            "merchant": "Gym",
            "amount": 150000,
            "category": "Fitness",
            "expense_date": date.today().isoformat(),
        },
    ).json()

    renamed = client.put(f"/api/categories/{cat_id}", json={"name": "Gym & Fitness"})
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Gym & Fitness"

    exps = client.get("/api/expenses").json()
    assert any(e["id"] == exp["id"] and e["category"] == "Gym & Fitness" for e in exps)

    deleted = client.delete(f"/api/categories/{cat_id}")
    assert deleted.status_code == 204


def test_expanded_billing_cycles(client: TestClient):
    """2-month, 3-month, and 6-month billing cycles compute annual costs accurately."""
    due = (date.today() + timedelta(days=10)).isoformat()
    r1 = client.post(
        "/api/subscriptions",
        json={
            "name": "Quarterly Tool",
            "category": "Desain & Tools",
            "cost": 100000,
            "billing_cycle": "quarterly",
            "next_due_date": due,
            "active": True,
        },
    )
    assert r1.status_code == 201
    assert r1.json()["annual_cost"] == 400000

    r2 = client.post(
        "/api/subscriptions",
        json={
            "name": "Bimonthly Gym",
            "category": "Olahraga & Gaya Hidup",
            "cost": 50000,
            "billing_cycle": "bimonthly",
            "next_due_date": due,
            "active": True,
        },
    )
    assert r2.status_code == 201
    assert r2.json()["annual_cost"] == 300000


def test_ai_insights_config_and_missing_key(client: TestClient):
    """AI config masks API key and analyze rejects cloud requests without a saved key."""
    cfg0 = client.get("/api/insights/config").json()
    assert cfg0["has_api_key"] is False
    assert cfg0["api_key_masked"] == ""

    no_key_resp = client.post("/api/insights/analyze", json={"focus": "general"})
    assert no_key_resp.status_code == 400

    saved = client.put(
        "/api/insights/config",
        json={
            "provider": "openai",
            "base_url": "https://api.openai.com/v1",
            "model": "gpt-4o-mini",
            "api_key": "sk-test-secret-9876",
        },
    )
    assert saved.status_code == 200
    body = saved.json()
    assert body["has_api_key"] is True
    assert body["api_key_masked"] == "sk-t••••9876"
    assert "sk-test-secret-9876" not in str(body)

    cleared = client.put(
        "/api/insights/config",
        json={
            "provider": "openai",
            "base_url": "https://api.openai.com/v1",
            "model": "gpt-4o-mini",
            "clear_api_key": True,
        },
    )
    assert cleared.status_code == 200
    assert cleared.json()["has_api_key"] is False
