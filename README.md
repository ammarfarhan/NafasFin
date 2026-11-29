# NafasFin 🌬️

NafasFin (*Bikin dompet lebih lega, kelola keuangan tanpa sesak*) is a personal financial awareness web application designed to help users monitor daily spending, audit recurring subscriptions, and scan receipts without compromising privacy. Built with a Next.js + Tailwind CSS admin UI, Better Auth JWT authentication, and a FastAPI + SQLite backend.

---

## ✨ Key Features

- **Financial Breath Dashboard**: Monitor remaining monthly and daily budgets in real-time with health status indicators (*Dompet Lega*, *Mulai Waspada*, *Anggaran Sesak*), 7-day spending trend bar charts, and category breakdowns.
- **Daily Tracker & Receipt Scanner (OCR)**:
  - **Manual & Searchable History**: Record, filter, and delete daily expenses with category and keyword search.
  - **In-Memory OCR**: Upload receipt images (PNG, JPG, WEBP) to automatically extract merchant name, date, line items, and total amount using RapidOCR / Tesseract—processed strictly in memory and **never stored to disk or database**.
- **Subscription Vault (Audit Bocor Halus)**:
  - Track weekly, monthly, and yearly subscriptions with due-date countdowns.
  - **Annual Cost Accumulation & What-If Simulator**: Calculate total yearly subscription spend and simulate potential annual savings by toggling off unused services.
- **Multi-User Authentication & Data Isolation**:
  - Email + password login and registration powered by **Better Auth** (`auth.db`), issuing short-lived EdDSA JWTs verified via JWKS by FastAPI.
  - Every user's expenses, subscriptions, and budget settings are isolated by `user_id` (legacy demo data is automatically claimed by the first registered user).
- **Responsive Admin UI & Dark Mode**:
  - Collapsible sidebar, quick search, breadcrumb header, split-screen auth pages, and persistent Light/Dark mode toggle.

---

## 🛠️ Technologies Used

- **Frontend**:
  - [Next.js 15 (App Router)](https://nextjs.org/) & [React 19](https://react.dev/) with TypeScript.
  - [Tailwind CSS v3.4](https://tailwindcss.com/) with custom design tokens and Light/Dark mode support.
  - [Lucide React](https://lucide.dev/) for icons and `next/font/google` (*IBM Plex Sans* & *JetBrains Mono*).
- **Authentication**:
  - [Better Auth](https://www.better-auth.com/) with `better-sqlite3` (`frontend/auth.db`) and JWT/JWKS plugin.
- **Backend & OCR**:
  - [FastAPI](https://fastapi.tiangolo.com/) + Python + SQLite (`backend/nafasfin.db`).
  - [PyJWT + Cryptography](https://pyjwt.readthedocs.io/) for stateless JWKS verification.
  - [Pillow](https://python-pillow.org/), [RapidOCR (`rapidocr-onnxruntime`)](https://github.com/RapidAI/RapidOCR), and [Tesseract OCR (`pytesseract`)](https://github.com/madmaze/pytesseract) for in-memory receipt scanning.

---

## 🚀 Getting Started & Setup

> [!IMPORTANT]
> Make sure you are running **Node.js 20+** (tested on Node v24) and **Python 3.9+** before starting. You also need to create `frontend/.env.local` from `frontend/.env.example` and run the Better Auth migration once.

### Step-by-Step Launch

#### 1. Backend Setup (FastAPI — Port `8000`)
```bash
cd backend
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

#### 2. Frontend & Auth Setup (Next.js — Port `3000`)
```bash
cd frontend
cp .env.example .env.local
# Edit .env.local and set BETTER_AUTH_SECRET (e.g. from `openssl rand -base64 32`)

npm install
npx @better-auth/cli migrate --config src/lib/auth.ts -y
npm run dev
```

Open **http://localhost:3000** in your browser. Unauthenticated visitors are redirected to `/login` (use `/register` to create your first account).

#### 3. Automated Backend Tests
```bash
cd backend
./.venv/bin/python -m pytest -v
```

---

## 📂 File Architecture

- **`backend/app/main.py`**: FastAPI routes for dashboard summary, budget settings, expenses, subscriptions, receipt OCR, and per-user demo reset.
- **`backend/app/auth.py`**: JWT verification dependency (`get_current_user_id`) using Better Auth's JWKS endpoint.
- **`backend/app/database.py`**: SQLite schema initialization, `user_id` scoping, and one-time legacy data claim for the first user.
- **`backend/app/ocr_service.py`**: In-memory receipt image preprocessing and Indonesian receipt text parsing.
- **`backend/tests/test_api.py`**: Pytest suite covering daily tracker, subscription annual calculator, OCR privacy, auth enforcement, and user isolation.
- **`frontend/src/lib/auth.ts` & `auth-client.ts`**: Better Auth server configuration (SQLite + JWT plugin) and React client.
- **`frontend/src/middleware.ts`**: Route protection redirecting unauthenticated requests to `/login`.
- **`frontend/src/components/NafasFinApp.tsx`**: Main application shell with collapsible sidebar, topbar search, dark/light mode toggle, and navigation.
- **`frontend/src/components/AuthForm.tsx`**: Split-screen login and registration form.
- **`frontend/src/components/DashboardView.tsx`**: Budget breath hero, KPI cards, 7-day trend chart, and category breakdown.
- **`frontend/src/components/DailyTrackerView.tsx`**: Expense entry form, receipt OCR uploader, and searchable transaction history.
- **`frontend/src/components/SubscriptionVaultView.tsx`**: Subscription manager and annual savings simulator.
