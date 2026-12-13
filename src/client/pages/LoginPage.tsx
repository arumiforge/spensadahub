import { useMutation } from "@tanstack/react-query";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; callback: (token: string) => void },
      ) => string;
    };
  }
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: "Login Google belum diaktifkan pada server Cloudflare Workers.",
  not_whitelisted:
    "Email Google Anda belum terdaftar dalam whitelist SMP Negeri 1 Dawe. Hubungi Super Admin/Tim Publikasi.",
  oauth_state_invalid: "Sesi login Google kedaluwarsa. Silakan ulangi kembali.",
  google_email_unverified: "Email Google belum terverifikasi.",
};

export function LoginPage() {
  const { authStatus, refreshAuth } = useAppSession();
  const { searchParams, navigate } = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(() => {
    const errCode = searchParams.get("error");
    return errCode ? (OAUTH_ERROR_MESSAGES[errCode] ?? "Gagal masuk dengan Google.") : null;
  });

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const siteKey = authStatus?.turnstileSiteKey;

  useEffect(() => {
    if (!siteKey || !turnstileRef.current) return;
    const scriptId = "cf-turnstile-script";
    const renderWidget = () => {
      if (window.turnstile && turnstileRef.current) {
        turnstileRef.current.innerHTML = "";
        window.turnstile.render(turnstileRef.current, {
          sitekey: siteKey,
          callback: (token) => setTurnstileToken(token),
        });
      }
    };

    if (!document.getElementById(scriptId)) {
      const s = document.createElement("script");
      s.id = scriptId;
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = renderWidget;
      document.head.appendChild(s);
    } else {
      renderWidget();
    }
  }, [siteKey]);

  const loginMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier,
          password,
          turnstileToken: turnstileToken || undefined,
        }),
      }),
    onSuccess: async () => {
      await refreshAuth();
      navigate("/", { replace: true });
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  const brand = authStatus?.brand;
  const logoSrc = brand?.logoAssetId
    ? `/api/assets/${brand.logoAssetId}`
    : "/icons/logo-spensada.svg";

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl md:grid-cols-12">
        {/* Left Institutional Panel */}
        <div className="flex flex-col justify-between bg-[#0F2942] p-7 text-white md:col-span-5 md:p-9">
          <div>
            <div className="flex items-center gap-3">
              <img
                src={logoSrc}
                alt="Logo SMP Negeri 1 Dawe"
                className="h-12 w-12 rounded-2xl bg-white/10 object-contain p-1"
              />
              <div>
                <p className="text-lg font-extrabold tracking-tight">
                  {brand?.appTitle ?? "SPENSADA HUB"}
                </p>
                <p className="text-xs font-medium text-amber-300">
                  {brand?.tagline ?? "Design. Organize. Publish."}
                </p>
              </div>
            </div>

            <h1 className="mt-8 text-2xl font-extrabold leading-snug">
              Pusat Desain &amp; Publikasi Resmi {brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Portal internal khusus Guru dan Tenaga Kependidikan untuk menemukan template Canva
              resmi, memantau kalender kegiatan sekolah, dan mengelola progres publikasi dalam satu
              pintu.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-white/15 bg-white/5 p-4 text-xs text-slate-200">
            <p className="font-bold text-amber-300">Motto PRIMA</p>
            <p className="mt-1">{brand?.motto ?? "Pintar, Religius, Inovatif, Maju, dan Asri"}</p>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="flex flex-col justify-center p-7 md:col-span-7 md:p-10">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
            <Lock className="h-3.5 w-3.5 text-[#0F2942]" /> Portal Internal Terbatas
          </div>
          <h2 className="mt-1.5 text-2xl font-extrabold text-slate-900">Masuk ke SPENSADA HUB</h2>
          <p className="mt-1 text-sm text-slate-600">
            Gunakan email sekolah/pribadi yang telah didaftarkan Admin atau masuk via Google.
          </p>

          {errorMsg ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setErrorMsg(null);
              loginMutation.mutate();
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Email atau Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                placeholder="nama@smp.belajar.id atau username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Masukkan password Anda"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            {siteKey ? <div ref={turnstileRef} className="pt-1" /> : null}

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#163A5F] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {loginMutation.isPending ? "Memverifikasi..." : "Masuk ke Portal"}
            </button>
          </form>

          {authStatus?.googleEnabled ? (
            <div className="mt-4">
              <div className="relative my-4 flex items-center justify-center">
                <span className="h-px w-full bg-slate-200" />
                <span className="bg-white px-3 text-xs font-semibold text-slate-400">ATAU</span>
                <span className="h-px w-full bg-slate-200" />
              </div>
              <a
                href="/api/auth/google/start"
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Masuk dengan Akun Google (@belajar.id / Gmail)
              </a>
            </div>
          ) : null}

          <p className="mt-6 text-center text-xs text-slate-500">
            Lupa password atau belum memiliki akses? Hubungi{" "}
            <strong className="text-slate-700">Admin Publikasi / Tim IT SMP 1 Dawe</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
