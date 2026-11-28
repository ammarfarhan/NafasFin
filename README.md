# NafasFin — Sistem Kesadaran Finansial Pribadi Berbasis Web

> *Bikin dompet lebih lega, kelola keuangan tanpa sesak.*

Dibuat berdasarkan proposal produk ICT **Kelompok 2 | IF701 | Informatika PJJ S1 — Universitas Siber Asia**.

## Tiga Pilar Utama
1. **Daily Tracker (Pencatatan Keuangan)**: Dashboard ringkas finansial (status ruang napas anggaran, batas harian & bulanan, grafik tren 7 hari, kategori pengeluaran) serta form pencatatan pengeluaran harian.
2. **Subscription Vault (Subscription Manager)**: Pencatatan layanan berlangganan rutin beserta countdown tanggal jatuh tempo dan **Kalkulator Akumulasi Biaya Subscription Tahunan** lengkap dengan simulasi penghematan ("audit bocor halus").
3. **Receipt Scanner (OCR)**: Terintegrasi di form pengeluaran harian dengan metode **Upload File** (tidak membutuhkan izin kamera paksa). Foto struk diproses di memori untuk mengekstrak nama toko, daftar item, dan total belanja ke form yang dapat disunting pengguna sebelum disimpan, serta **tidak pernah disimpan ke database**.

## Arsitektur & Teknologi
- **Frontend**: TypeScript + Next.js 15 (App Router) + Tailwind CSS (`d:\NafasFin\frontend`)
- **Backend**: Python + FastAPI + SQLite + Pillow + Tesseract OCR (`d:\NafasFin\backend`)

## Cara Menjalankan Secara Lokal

### 1. Backend (FastAPI)
```powershell
cd d:\NafasFin\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (Next.js)
```powershell
cd d:\NafasFin\frontend
npm run dev
```
Lalu buka http://localhost:3000 di browser.

### Menjalankan Pengujian Otomatis (Rencana Pengujian Sederhana)
```powershell
cd d:\NafasFin\backend
.\.venv\Scripts\python.exe -m pytest -v
```
