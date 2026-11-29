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


def _ensure_user_id_column(conn: sqlite3.Connection, table: str) -> None:
    """Migrasi ringan: tambahkan kolom user_id pada database lama (single-user)."""
    columns = [row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    if "user_id" not in columns:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN user_id TEXT")


def _migrate_subscriptions_cycle_check(conn: sqlite3.Connection) -> None:
    """Perluas CHECK constraint billing_cycle pada tabel subscriptions lama jika belum mendukung siklus baru."""
    row = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='subscriptions'"
    ).fetchone()
    if row is None or "'bimonthly'" in (row["sql"] or ""):
        return
    conn.executescript(
        """
        CREATE TABLE subscriptions_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            cost INTEGER NOT NULL CHECK (cost >= 0),
            billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly')),
            next_due_date TEXT NOT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO subscriptions_new (id, user_id, name, category, cost, billing_cycle, next_due_date, active, notes, created_at)
        SELECT id, user_id, name, category, cost, billing_cycle, next_due_date, active, notes, created_at FROM subscriptions;
        DROP TABLE subscriptions;
        ALTER TABLE subscriptions_new RENAME TO subscriptions;
        """
    )


def init_db(seed_if_empty: bool = True) -> None:
    """Create tables if they do not exist and optionally seed sample data."""
    with get_connection() as conn:
        conn.executescript(
            """
            -- Tabel lama (single-user); dipertahankan sebagai sumber migrasi ke user pertama
            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                monthly_budget INTEGER NOT NULL DEFAULT 3000000,
                daily_budget INTEGER NOT NULL DEFAULT 100000,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS user_settings (
                user_id TEXT PRIMARY KEY,
                monthly_budget INTEGER NOT NULL DEFAULT 3000000,
                daily_budget INTEGER NOT NULL DEFAULT 100000,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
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
                user_id TEXT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                cost INTEGER NOT NULL CHECK (cost >= 0),
                billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly')),
                next_due_date TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                name TEXT NOT NULL,
                kind TEXT NOT NULL CHECK (kind IN ('expense', 'subscription')),
                color TEXT NOT NULL DEFAULT '#5156be',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, kind, name)
            );

            CREATE TABLE IF NOT EXISTS ai_settings (
                user_id TEXT PRIMARY KEY,
                provider TEXT NOT NULL DEFAULT 'openai',
                base_url TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
                model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
                api_key TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        _ensure_user_id_column(conn, "expenses")
        _ensure_user_id_column(conn, "subscriptions")
        _migrate_subscriptions_cycle_check(conn)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user_id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id, kind)")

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
                # Data demo awal tanpa pemilik; akan diklaim oleh user pertama yang mendaftar
                _insert_seed_data(conn, None)


def claim_legacy_data(user_id: str) -> None:
    """Berikan data lama (tanpa pemilik) ke user pertama yang terautentikasi. Hanya sekali."""
    with get_connection() as conn:
        claimed = conn.execute("SELECT value FROM meta WHERE key = 'legacy_claimed'").fetchone()
        if claimed is not None:
            return
        conn.execute("UPDATE expenses SET user_id = ? WHERE user_id IS NULL", (user_id,))
        conn.execute("UPDATE subscriptions SET user_id = ? WHERE user_id IS NULL", (user_id,))
        legacy = conn.execute(
            "SELECT monthly_budget, daily_budget FROM settings WHERE id = 1"
        ).fetchone()
        if legacy is not None:
            conn.execute(
                """
                INSERT OR IGNORE INTO user_settings (user_id, monthly_budget, daily_budget)
                VALUES (?, ?, ?)
                """,
                (user_id, legacy["monthly_budget"], legacy["daily_budget"]),
            )
        conn.execute("INSERT INTO meta (key, value) VALUES ('legacy_claimed', ?)", (user_id,))


DEFAULT_CATEGORIES: list[tuple[str, str, str]] = [
    ("Makan & Minum", "expense", "#5156be"),
    ("Kopi & Nongkrong", "expense", "#2ab57d"),
    ("Belanja Harian", "expense", "#4ba6ef"),
    ("Transportasi", "expense", "#ffbf53"),
    ("Tagihan & Pulsa", "expense", "#fd625e"),
    ("Hiburan", "expense", "#7176cf"),
    ("Lainnya", "expense", "#74788d"),
    ("Musik & Hiburan", "subscription", "#5156be"),
    ("Streaming Video", "subscription", "#fd625e"),
    ("Cloud & Produktivitas", "subscription", "#4ba6ef"),
    ("Desain & Tools", "subscription", "#2ab57d"),
    ("AI & Edukasi", "subscription", "#ffbf53"),
    ("Olahraga & Gaya Hidup", "subscription", "#7176cf"),
    ("Lainnya", "subscription", "#74788d"),
]


def ensure_default_categories(conn: sqlite3.Connection, user_id: str) -> None:
    """Seed default expense & subscription categories for a user if they have none yet."""
    count = conn.execute(
        "SELECT COUNT(*) AS c FROM categories WHERE user_id = ?", (user_id,)
    ).fetchone()["c"]
    if count == 0:
        conn.executemany(
            "INSERT OR IGNORE INTO categories (user_id, name, kind, color) VALUES (?, ?, ?, ?)",
            [(user_id, name, kind, color) for name, kind, color in DEFAULT_CATEGORIES],
        )


def reset_to_seed_data(user_id: str) -> None:
    """Hapus data milik user dan pulihkan dataset simulasi."""
    with get_connection() as conn:
        conn.execute("DELETE FROM expenses WHERE user_id = ?", (user_id,))
        conn.execute("DELETE FROM subscriptions WHERE user_id = ?", (user_id,))
        conn.execute(
            """
            INSERT INTO user_settings (user_id, monthly_budget, daily_budget)
            VALUES (?, 3000000, 100000)
            ON CONFLICT(user_id) DO UPDATE SET
                monthly_budget = 3000000, daily_budget = 100000, updated_at = CURRENT_TIMESTAMP
            """,
            (user_id,),
        )
        _insert_seed_data(conn, user_id)


def _insert_seed_data(conn: sqlite3.Connection, user_id: str | None) -> None:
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
        INSERT INTO expenses (user_id, merchant, amount, category, expense_date, notes, items_json, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [(user_id, *row) for row in sample_expenses],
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
        INSERT INTO subscriptions (user_id, name, category, cost, billing_cycle, next_due_date, active, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [(user_id, *row) for row in sample_subscriptions],
    )
