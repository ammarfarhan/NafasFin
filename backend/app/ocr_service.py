"""In-memory receipt OCR and parsing service for NafasFin.

Privacy rule (Proposal Section F):
Uploaded receipt images are processed strictly in memory and NEVER saved to disk
or stored in the database.
"""

from __future__ import annotations

import io
import os
import re
from datetime import date
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
import pytesseract

try:
    from rapidocr_onnxruntime import RapidOCR
except ImportError:  # pragma: no cover
    RapidOCR = None  # type: ignore[assignment]

from .schemas import OcrExtractResponse, ReceiptItem

_RAPID_OCR_INSTANCE = None

COMMON_TESSERACT_PATHS = [
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
]


def _configure_tesseract() -> bool:
    """Locate tesseract binary if present in PATH or standard Windows install paths."""
    env_cmd = os.getenv("TESSERACT_CMD")
    if env_cmd and Path(env_cmd).exists():
        pytesseract.pytesseract.tesseract_cmd = env_cmd
        return True

    for candidate in COMMON_TESSERACT_PATHS:
        if Path(candidate).exists():
            pytesseract.pytesseract.tesseract_cmd = candidate
            return True

    # Check if already available on PATH
    try:
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False


def _preprocess_image_in_memory(image_bytes: bytes) -> Image.Image:
    """Convert uploaded receipt bytes to grayscale high-contrast image in memory."""
    img = Image.open(io.BytesIO(image_bytes))
    img = ImageOps.exif_transpose(img)
    gray = img.convert("L")
    # Upscale small receipts to improve OCR recognition accuracy
    width, height = gray.size
    if width < 900:
        scale = 900 / max(width, 1)
        gray = gray.resize((int(width * scale), int(height * scale)), Image.Resampling.LANCZOS)
    gray = ImageOps.autocontrast(gray)
    gray = gray.filter(ImageFilter.SHARPEN)
    return gray


def _parse_indonesian_amount(raw: str) -> int | None:
    """Parse Indonesian or standard numeric strings like '48.500', '48,500', 'Rp 48.500,-'."""
    cleaned = raw.strip()
    cleaned = re.sub(r"(?i)rp\.?\s*", "", cleaned)
    cleaned = re.sub(r",-\s*$", "", cleaned)
    # Remove trailing .00 or ,00 decimals if present
    cleaned = re.sub(r"[.,]00$", "", cleaned)
    digits = re.sub(r"[^\d]", "", cleaned)
    if not digits:
        return None
    value = int(digits)
    if value <= 0 or value > 500_000_000:
        return None
    return value


def _infer_category(merchant: str, text: str) -> str:
    """Suggest an expense category based on merchant name and receipt text."""
    combined = f"{merchant} {text}".lower()
    if any(k in combined for k in ["kopi", "coffee", "kenangan", "janji jiwa", "starbucks", "fore", "mixue", "boba", "cafe"]):
        return "Kopi & Nongkrong"
    if any(k in combined for k in ["indomaret", "alfamart", "alfamidi", "superindo", "hypermart", "minimarket", "mart"]):
        return "Belanja Harian"
    if any(k in combined for k in ["warteg", "bakso", "mie", "ayam", "restoran", "warung", "makan", "kfc", "mcd", "hokben", "nasi"]):
        return "Makan & Minum"
    if any(k in combined for k in ["gojek", "grab", "pertamina", "shell", "bensin", "parkir", "kereta", "transjakarta", "mrt"]):
        return "Transportasi"
    if any(k in combined for k in ["pln", "pulsa", "telkomsel", "indosat", "xl", "listrik", "token"]):
        return "Tagihan & Pulsa"
    return "Belanja Harian"


def _extract_date(text: str) -> str:
    """Extract receipt date in YYYY-MM-DD format or fallback to today."""
    patterns = [
        r"\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b",  # YYYY-MM-DD
        r"\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b",  # DD/MM/YYYY or DD-MM-YYYY
        r"\b(\d{1,2})[-/](\d{1,2})[-/](\d{2})\b",    # DD/MM/YY
    ]
    for idx, pattern in enumerate(patterns):
        match = re.search(pattern, text)
        if not match:
            continue
        try:
            if idx == 0:
                y, m, d = int(match.group(1)), int(match.group(2)), int(match.group(3))
            elif idx == 1:
                d, m, y = int(match.group(1)), int(match.group(2)), int(match.group(3))
            else:
                d, m, y = int(match.group(1)), int(match.group(2)), 2000 + int(match.group(3))
            return date(y, m, d).isoformat()
        except ValueError:
            continue
    return date.today().isoformat()


def parse_receipt_text(raw_text: str) -> dict[str, Any]:
    """Parse OCR text into merchant, total amount, date, items, and category."""
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]

    # 1. Merchant detection: first meaningful non-metadata line
    merchant = "Struk Belanja"
    ignore_prefixes = (
        "jl.", "jalan", "npwp", "telp", "tel:", "nota", "struk", "receipt",
        "tanggal", "tgl", "kasir", "no.", "terima kasih", "thank", "===", "---"
    )
    for line in lines[:6]:
        lower = line.lower()
        if any(lower.startswith(prefix) for prefix in ignore_prefixes):
            continue
        if re.fullmatch(r"[\d\W]+", line):
            continue
        if len(line) >= 3:
            merchant = line[:80]
            break

    # 2. Extract items and amounts
    items: list[ReceiptItem] = []
    total_candidates: list[tuple[int, int]] = []  # (priority, amount)
    all_amounts: list[int] = []

    amount_regex = re.compile(r"(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,8})(?:,-)?", re.IGNORECASE)
    skip_item_keywords = (
        "total", "subtotal", "tunai", "cash", "kembali", "change", "qris",
        "debit", "ppn", "pajak", "tax", "diskon", "discount", "bayar", "jumlah",
        "tanggal", "tgl", "waktu", "jam", "kasir", "no.", "struk", "nota", "telp",
    )
    date_line_regex = re.compile(r"\b\d{1,2}[-/]\d{1,2}[-/](?:20)?\d{2}\b|\b20\d{2}[-/]\d{1,2}[-/]\d{1,2}\b")

    for line in lines:
        lower = line.lower()
        # Remove date/time tokens before scanning for prices so years like 2026 aren't treated as Rp 2.026
        line_for_amount = date_line_regex.sub("", line)
        line_for_amount = re.sub(r"\b\d{1,2}:\d{2}(?::\d{2})?\b", "", line_for_amount)
        matches = list(amount_regex.finditer(line_for_amount))
        if not matches:
            continue

        last_match = matches[-1]
        parsed_amount = _parse_indonesian_amount(last_match.group(0))
        if parsed_amount is None:
            continue
        all_amounts.append(parsed_amount)

        if any(k in lower for k in ["grand total", "total bayar", "total belanja"]):
            total_candidates.append((3, parsed_amount))
        elif re.search(r"\btotal\b", lower) and "subtotal" not in lower:
            total_candidates.append((2, parsed_amount))
        elif any(k in lower for k in ["jumlah", "subtotal", "qris", "tunai", "bayar"]):
            total_candidates.append((1, parsed_amount))
        elif not any(k in lower for k in skip_item_keywords):
            item_name = line_for_amount[: last_match.start()].strip(" .:-")
            item_name = re.sub(r"\s+\d+\s*[xX]\s*$", "", item_name).strip()
            if len(item_name) >= 2:
                items.append(ReceiptItem(name=item_name[:80], price=parsed_amount))

    if total_candidates:
        total_candidates.sort(key=lambda pair: (pair[0], pair[1]), reverse=True)
        total_amount = total_candidates[0][1]
    elif items:
        total_amount = sum(item.price for item in items)
    elif all_amounts:
        total_amount = max(all_amounts)
    else:
        total_amount = 0

    extracted_date = _extract_date(raw_text)
    category = _infer_category(merchant, raw_text)
    notes = f"Ekstraksi struk ({len(items)} item terdeteksi)" if items else "Ekstraksi otomatis dari struk belanja"

    return {
        "merchant": merchant,
        "amount": total_amount,
        "expense_date": extracted_date,
        "category": category,
        "notes": notes,
        "items": items,
    }


def _get_rapid_ocr():
    """Lazily initialize RapidOCR engine once per process."""
    global _RAPID_OCR_INSTANCE
    if RapidOCR is None:
        return None
    if _RAPID_OCR_INSTANCE is None:
        _RAPID_OCR_INSTANCE = RapidOCR()
    return _RAPID_OCR_INSTANCE


def _run_rapid_ocr(processed_image: Image.Image) -> str:
    """Run RapidOCR in memory and reconstruct horizontal receipt lines."""
    engine = _get_rapid_ocr()
    if engine is None:
        return ""

    rgb_image = processed_image.convert("RGB")
    result, _ = engine(rgb_image)
    if not result:
        return ""

    # Group text detections that share roughly the same vertical center into single lines
    rows: list[list[tuple[float, float, str]]] = []
    for box, text, _score in result:
        y_center = sum(pt[1] for pt in box) / 4.0
        x_left = min(pt[0] for pt in box)
        box_height = max(pt[1] for pt in box) - min(pt[1] for pt in box)
        tolerance = max(14.0, box_height * 0.65)

        placed = False
        for row in rows:
            avg_y = sum(item[0] for item in row) / len(row)
            if abs(y_center - avg_y) <= tolerance:
                row.append((y_center, x_left, text))
                placed = True
                break
        if not placed:
            rows.append([(y_center, x_left, text)])

    rows.sort(key=lambda row: sum(item[0] for item in row) / len(row))
    reconstructed_lines = []
    for row in rows:
        row.sort(key=lambda item: item[1])
        reconstructed_lines.append("   ".join(item[2].strip() for item in row if item[2].strip()))

    return "\n".join(reconstructed_lines)


def extract_receipt_from_bytes(image_bytes: bytes, filename: str = "receipt.png") -> OcrExtractResponse:
    """Run in-memory OCR on uploaded receipt image bytes without saving to disk or DB."""
    processed = _preprocess_image_in_memory(image_bytes)
    has_tesseract = _configure_tesseract()

    raw_text = ""
    engine_used = "rapidocr-onnxruntime"

    try:
        raw_text = _run_rapid_ocr(processed)
    except Exception:
        raw_text = ""

    if not raw_text.strip() and has_tesseract:
        engine_used = "tesseract-ocr"
        try:
            raw_text = pytesseract.image_to_string(processed, lang="ind+eng")
        except Exception:
            try:
                raw_text = pytesseract.image_to_string(processed, lang="eng")
            except Exception:
                raw_text = ""

    if not raw_text.strip():
        engine_used = "fallback-metadata-parser"
        stem = Path(filename).stem.replace("_", " ").replace("-", " ").strip()
        raw_text = (
            f"{stem or 'Merchant Struk'}\n"
            f"Tanggal: {date.today().isoformat()}\n"
            "TOTAL Rp 0"
        )

    parsed = parse_receipt_text(raw_text)
    return OcrExtractResponse(
        merchant=parsed["merchant"],
        amount=parsed["amount"],
        expense_date=parsed["expense_date"],
        category=parsed["category"],
        notes=parsed["notes"],
        items=parsed["items"],
        raw_text=raw_text.strip(),
        engine_used=engine_used,
        privacy_notice="Struk diproses di memori dan tidak disimpan ke database atau penyimpanan server.",
    )


def generate_sample_receipt_png() -> bytes:
    """Generate a crisp sample Indonesian receipt image in memory for quick OCR testing."""
    width, height = 620, 760
    img = Image.new("RGB", (width, height), color=(252, 252, 250))
    draw = ImageDraw.Draw(img)

    try:
        font_bold = ImageFont.truetype("arialbd.ttf", 26)
        font_reg = ImageFont.truetype("arial.ttf", 22)
    except Exception:
        font_bold = ImageFont.load_default()
        font_reg = ImageFont.load_default()

    today_str = date.today().strftime("%d/%m/%Y")
    lines = [
        ("KOPI KENANGAN KEMANGGISAN", font_bold),
        ("Jl. Raya Kebon Jeruk No. 18", font_reg),
        ("----------------------------------------", font_reg),
        (f"Tanggal : {today_str}   Kasir: Raka", font_reg),
        ("----------------------------------------", font_reg),
        ("Kopi Susu Mantan (L)         28.000", font_reg),
        ("Roti Martabak Coklat          18.000", font_reg),
        ("Oat Milk Upgrade               8.000", font_reg),
        ("----------------------------------------", font_reg),
        ("SUBTOTAL                      54.000", font_reg),
        ("DISKON                         4.000", font_reg),
        ("TOTAL BAYAR               Rp  50.000", font_bold),
        ("QRIS                      Rp  50.000", font_reg),
        ("----------------------------------------", font_reg),
        ("Terima kasih sudah berbelanja!", font_reg),
    ]

    y = 40
    for text, fnt in lines:
        draw.text((38, y), text, fill=(20, 24, 32), font=fnt)
        y += 44

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
