"""SQLite database setup and simulation seed data for NafasFin."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path
from typing import Iterator

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "nafasfin.db"


def get_db_path() -> Path:
    """Return configured SQLite database path."""
    override = os.getenv("NAFASFIN_DB_PATH")
    return Path(override) if override else DEFAULT_DB_PATH


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row_factory enabled."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(seed_if_empty: bool = True) -> None:
    """Create tables if they do not exist and optionally seed sample data."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                monthly_budget INTEGER NOT NULL DEFAULT 3000000,
                daily_budget INTEGER NOT NULL DEFAULT 100000,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                merchant TEXT NOT NULL,
                amount INTEGER NOT NULL CHECK (amount >= 0),
                category TEXT NOT NULL,
                expense_date TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                items_json TEXT NOT NULL DEFAULT '[]',
                source TEXT NOT NULL DEFAULT 'manual',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS subscriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                cost INTEGER NOT NULL CHECK (cost >= 0),
                billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('weekly', 'monthly', 'yearly')),
                next_due_date TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        settings_row = conn.execute("SELECT id FROM settings WHERE id = 1").fetchone()
        if settings_row is None:
            conn.execute(
                "INSERT INTO settings (id, monthly_budget, daily_budget) VALUES (1, ?, ?)",
                (3000000, 100000),
            )

        if seed_if_empty:
            exp_count = conn.execute("SELECT COUNT(*) AS c FROM expenses").fetchone()["c"]
            sub_count = conn.execute("SELECT COUNT(*) AS c FROM subscriptions").fetchone()["c"]
            if exp_count == 0 and sub_count == 0:
                _insert_seed_data(conn)


def reset_to_seed_data() -> None:
    """Clear expenses and subscriptions and restore simulation dataset."""
    with get_connection() as conn:
        conn.execute("DELETE FROM expenses")
        conn.execute("DELETE FROM subscriptions")
        conn.execute(
            "UPDATE settings SET monthly_budget = 3000000, daily_budget = 100000, updated_at = CURRENT_TIMESTAMP WHERE id = 1"
        )
        _insert_seed_data(conn)


def _insert_seed_data(conn: sqlite3.Connection) -> None:
    """Insert realistic Indonesian Gen Z / student simulation records."""
    today = date.today()
    sample_expenses = [
        (
            "Kopi Kenangan - Es Kopi Susu",
            24000,
            "Kopi & Nongkrong",
            today.isoformat(),
            "Ngopi pagi sebelum kelas",
            '[{"name": "Kopi Kenangan Mantan (R)", "price": 24000}]',
            "manual",
        ),
        (
            "Warteg Bahari",
            22000,
            "Makan & Minum",
            today.isoformat(),
            "Makan siang nasi + ayam + es teh",
            '[{"name": "Paket Ayam Goreng", "price": 18000}, {"name": "Es Teh Manis", "price": 4000}]',
            "manual",
        ),
        (
            "Indomaret Kemanggisan",
            48500,
            "Belanja Harian",
            (today - timedelta(days=1)).isoformat(),
            "Snack, air mineral, dan sabun",
            '[{"name": "Le Minerale 1.5L", "price": 6500}, {"name": "Roti Tawar", "price": 18000}, {"name": "Sabun Cair", "price": 24000}]',
            "ocr",
        ),
        (
            "Gojek - GoRide Kampus",
            19000,
            "Transportasi",
            (today - timedelta(days=2)).isoformat(),
            "Berangkat ke kampus",
            "[]",
            "manual",
        ),
        (
            "Alfamart Express",
            36000,
            "Belanja Harian",
            (today - timedelta(days=3)).isoformat(),
            "Kebutuhan kos mingguan",
            "[]",
            "ocr",
        ),
        (
            "Mixue Ice Cream & Tea",
            28000,
            "Kopi & Nongkrong",
            (today - timedelta(days=4)).isoformat(),
            "Jajan sore bareng teman",
            "[]",
            "manual",
        ),
    ]
    conn.executemany(
        """
        INSERT INTO expenses (merchant, amount, category, expense_date, notes, items_json, source)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        sample_expenses,
    )

    sample_subscriptions = [
        (
            "Spotify Premium Student",
            "Musik & Hiburan",
            27500,
            "monthly",
            (today + timedelta(days=3)).isoformat(),
            1,
            "Diskon mahasiswa",
        ),
        (
            "iCloud+ 50GB",
            "Cloud & Produktivitas",
            15000,
            "monthly",
            (today + timedelta(days=6)).isoformat(),
            1,
            "Backup foto & tugas kuliah",
        ),
        (
            "Canva Pro",
            "Desain & Tools",
            95000,
            "monthly",
            (today + timedelta(days=14)).isoformat(),
            1,
            "Dipakai bikin presentasi & poster",
        ),
        (
            "Netflix Mobile",
            "Streaming Video",
            54000,
            "monthly",
            (today + timedelta(days=19)).isoformat(),
            1,
            "Nonton weekend",
        ),
        (
            "Domain .my.id Portofolio",
            "Cloud & Produktivitas",
            120000,
            "yearly",
            (today + timedelta(days=45)).isoformat(),
            1,
            "Perpanjangan tahunan",
        ),
    ]
    conn.executemany(
        """
        INSERT INTO subscriptions (name, category, cost, billing_cycle, next_due_date, active, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        sample_subscriptions,
    )
