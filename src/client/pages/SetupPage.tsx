import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { apiRequest } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

export function SetupPage() {
  const { authStatus, refreshAuth } = useAppSession();
  const { navigate } = useRouter();

  const [name, setName] = useState("Admin Publikasi SMP 1 Dawe");
  const [email, setEmail] = useState(
    authStatus?.initialAdminEmailHint || "admin@smp1dawekudus.sch.id",
  );
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [seedInitialData, setSeedInitialData] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const setupMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/setup", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          whatsapp: whatsapp || undefined,
          password,
          seedInitialData,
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="flex items-center gap-3">
          <img
            src="/icons/logo-spensada.svg"
            alt="Logo SPENSADA HUB"
            className="h-12 w-12 rounded-2xl object-contain"
          />
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-800">
              <ShieldCheck className="h-3.5 w-3.5" /> Setup Pertama Portal
            </span>
            <h1 className="mt-1 text-xl font-extrabold text-[#0F2942]">
              Aktivasi {brand?.appTitle ?? "SPENSADA HUB"}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Database D1 masih kosong. Buat akun <strong>Super Admin</strong> pertama untuk SMP Negeri
          1 Dawe Kudus. Halaman ini akan terkunci otomatis setelah Super Admin aktif.
        </p>

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {errorMsg}
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setErrorMsg(null);
            setupMutation.mutate();
          }}
          className="mt-5 space-y-4"
        >
          <div>
            <label className="block text-sm font-semibold text-slate-700">Nama Lengkap Admin</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Email Resmi Admin (Whitelisted)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Nomor WhatsApp (Opsional)
            </label>
            <input
              type="tel"
              placeholder="0812xxxxxxxx"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Password Super Admin (min. 8 karakter)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <input
              type="checkbox"
              checked={seedInitialData}
              onChange={(e) => setSeedInitialData(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F2942]"
            />
            <span className="text-sm text-slate-700">
              <strong className="block text-slate-900">
                Muat Data Awal & Kerangka Kalender SMP 1 Dawe 2026/2027
              </strong>
              <span className="text-xs text-slate-500">
                Otomatis mengisi 15 Kategori, 10 Tema Warna, 14 Preset Format, 16 Contoh Template, 4
                Template Pack, dan Kalender Kegiatan Juli–Juni.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={setupMutation.isPending}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#163A5F] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {setupMutation.isPending
              ? "Menginisialisasi Database D1..."
              : "Aktifkan SPENSADA HUB Sekarang"}
          </button>
        </form>
      </div>
    </div>
  );
}
