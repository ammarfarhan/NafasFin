"use client";

import { FormEvent, useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Quote, Wind } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Mode = "login" | "register";

const SLIDES = [
  {
    quote:
      "“Pantau batas harian dan bulanan secara real-time supaya dompet tetap lega dan pengeluaran kecil tidak terasa sesak.”",
    author: "Daily Tracker",
    role: "Kesadaran Finansial Harian",
  },
  {
    quote:
      "“Audit semua layanan berlangganan dan lihat akumulasi biaya tahunannya agar tidak ada bocor halus yang terlewat.”",
    author: "Subscription Vault",
    role: "Kalkulator Biaya Tahunan",
  },
  {
    quote:
      "“Upload foto struk belanja dan biarkan OCR mengisi form secara otomatis di memori—tanpa pernah menyimpan foto ke database.”",
    author: "Receipt Scanner OCR",
    role: "Privasi Terjaga",
  },
];

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const isRegister = mode === "register";
  const uid = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = isRegister
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(result.error.message || "Autentikasi gagal. Periksa kembali data Anda.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan jaringan.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full min-h-[42px] rounded border border-[#e9e9ef] bg-slate-50/40 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-violet-400 focus:bg-white focus:outline-none focus:ring focus:ring-violet-500/20 dark:border-zinc-600 dark:bg-zinc-700/50 dark:text-gray-100 dark:placeholder:text-zinc-400 dark:focus:bg-zinc-700";

  return (
    <div className="min-h-screen md:overflow-hidden">
      <div className="grid min-h-screen grid-cols-1 md:grid-cols-12">
        {/* Left Auth Panel (Minia style) */}
        <div className="relative z-20 col-span-12 bg-white dark:bg-zinc-800 md:col-span-5 lg:col-span-4 xl:col-span-4">
          <div className="flex min-h-screen flex-col justify-between p-8 xl:p-12">
            {/* Brand */}
            <div className="mx-auto">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500 text-white shadow-sm shadow-violet-200 dark:shadow-none">
                  <Wind className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xl font-semibold tracking-tight text-slate-800 dark:text-white">
                  Nafas<span className="text-violet-500">Fin</span>
                </span>
              </Link>
            </div>

            {/* Form */}
            <div className="mx-auto my-8 w-full max-w-sm">
              <div className="text-center">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-gray-100">
                  {isRegister ? "Daftar Akun NafasFin" : "Selamat Datang Kembali!"}
                </h1>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-gray-400">
                  {isRegister
                    ? "Buat akun gratis untuk mulai kelola keuangan."
                    : "Masuk untuk melanjutkan ke dashboard NafasFin."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                {isRegister && (
                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-gray-200"
                      htmlFor={`${uid}-name`}
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id={`${uid}-name`}
                      required
                      autoComplete="name"
                      placeholder="Masukkan nama Anda"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                )}

                <div>
                  <label
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-gray-200"
                    htmlFor={`${uid}-email`}
                  >
                    Email
                  </label>
                  <input
                    id={`${uid}-email`}
                    type="email"
                    inputMode="email"
                    required
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-gray-200"
                    htmlFor={`${uid}-password`}
                  >
                    Password
                  </label>
                  <div className="flex">
                    <input
                      id={`${uid}-password`}
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete={isRegister ? "new-password" : "current-password"}
                      placeholder="Minimal 8 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${inputClass} rounded-r-none`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                      aria-pressed={showPassword}
                      className="flex min-h-[42px] items-center justify-center rounded-r border border-l-0 border-[#e9e9ef] bg-slate-50 px-3.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:border-zinc-600 dark:bg-zinc-700 dark:text-gray-200 dark:hover:bg-zinc-600"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div aria-live="polite" role="status">
                  {error && (
                    <p className="rounded border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="minia-btn-primary w-full py-2.5 text-sm shadow-md shadow-violet-200 dark:shadow-none"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {submitting ? "Memproses..." : isRegister ? "Daftar Sekarang" : "Masuk"}
                </button>
              </form>

              <div className="mt-8 text-center">
                <p className="text-sm text-slate-500 dark:text-gray-300">
                  {isRegister ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
                  <Link
                    href={isRegister ? "/login" : "/register"}
                    className="font-semibold text-violet-500 hover:underline dark:text-violet-300"
                  >
                    {isRegister ? "Masuk di sini" : "Daftar sekarang"}
                  </Link>
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center text-xs text-slate-500 dark:text-gray-400">
              © {new Date().getFullYear()} NafasFin • Kesadaran Finansial Pribadi
            </div>
          </div>
        </div>

        {/* Right Hero Panel (Minia auth-bg + violet overlay + floating bubbles) */}
        <div className="relative hidden md:col-span-7 md:block lg:col-span-8 xl:col-span-8">
          <div className="relative flex h-full min-h-screen items-center justify-center overflow-hidden bg-[url('/images/auth-bg.jpg')] bg-cover bg-center p-8">
            <div className="absolute inset-0 bg-violet-500/90" />

            {/* Floating Bubbles */}
            <ul className="bg-bubbles pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <li className="absolute left-[10%] h-10 w-10 rounded-3xl bg-white/10" />
              <li className="absolute left-[20%] h-28 w-28 rounded-3xl bg-white/10" />
              <li className="absolute left-[25%] h-10 w-10 rounded-3xl bg-white/10" />
              <li className="absolute left-[40%] h-20 w-20 rounded-3xl bg-white/10" />
              <li className="absolute left-[70%] h-24 w-24 rounded-3xl bg-white/10" />
              <li className="absolute left-[70%] h-32 w-32 rounded-3xl bg-white/10" />
              <li className="absolute left-[32%] h-36 w-36 rounded-3xl bg-white/10" />
              <li className="absolute left-[55%] h-20 w-20 rounded-3xl bg-white/10" />
              <li className="absolute left-[25%] h-12 w-12 rounded-3xl bg-white/10" />
              <li className="absolute left-[90%] h-36 w-36 rounded-3xl bg-white/10" />
            </ul>

            {/* Feature Quote Carousel */}
            <div className="relative z-10 w-full max-w-2xl px-4 text-white">
              <Quote className="h-9 w-9 text-green-300" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-medium leading-relaxed text-white sm:text-2xl">
                {SLIDES[activeSlide].quote}
              </h2>
              <div className="mt-6">
                <p className="text-base font-semibold text-white">{SLIDES[activeSlide].author}</p>
                <p className="text-sm text-white/70">{SLIDES[activeSlide].role}</p>
              </div>

              <div className="mt-8 flex items-center gap-2.5">
                {SLIDES.map((slide, idx) => (
                  <button
                    key={slide.author}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}: ${slide.author}`}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === activeSlide ? "w-7 bg-white" : "w-2.5 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
