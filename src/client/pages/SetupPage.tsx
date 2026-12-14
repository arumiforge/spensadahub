import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { apiRequest } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

export function SetupPage() {
  const { authStatus, refreshAuth } = useAppSession();
  const { navigate } = useRouter();

  const [name, setName] = useState("SMP 1 Dawe Publication Admin");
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
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] p-4">
      <div className="ds-panel w-full max-w-lg p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3 border-b border-[#E5E5E5] pb-4">
          <img
            src="/icons/logo-spensada.svg"
            alt="SPENSADA HUB Logo"
            className="h-10 w-10 rounded-md border border-[#E0E0E0] object-contain"
          />
          <div>
            <span className="inline-flex items-center gap-1 rounded border border-[#0A0A0A] bg-[#0A0A0A] px-2 py-0.5 font-mono text-[10.5px] font-medium text-white uppercase">
              <ShieldCheck className="h-3 w-3" /> System Bootstrap / D1 Init
            </span>
            <h1 className="mt-1 text-[19px] font-semibold tracking-tight text-[#0A0A0A]">
              Activate {brand?.appTitle ?? "SPENSADA HUB"}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-[#525252]">
          The D1 database is still empty. Create the first{" "}
          <strong className="text-[#0A0A0A]">Super Admin</strong> account for SMP Negeri 1 Dawe
          Kudus. This setup page will lock automatically once the Super Admin is active.
        </p>

        {errorMsg ? (
          <div className="mt-4 rounded-md border border-[#0A0A0A] border-l-[3px] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] font-medium text-[#0A0A0A]">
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
            <label className="ds-label">Admin Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ds-input"
            />
          </div>

          <div>
            <label className="ds-label">Official Admin Email (Whitelisted)</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ds-input"
            />
          </div>

          <div>
            <label className="ds-label">WhatsApp Number (Optional)</label>
            <input
              type="tel"
              placeholder="0812xxxxxxxx"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="ds-input"
            />
          </div>

          <div>
            <label className="ds-label">Super Admin Password (min. 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="ds-input"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3.5">
            <input
              type="checkbox"
              checked={seedInitialData}
              onChange={(e) => setSeedInitialData(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#BDBDBD] accent-[#0A0A0A]"
            />
            <span className="text-[13px] text-[#404040]">
              <strong className="block font-semibold text-[#0A0A0A]">
                Load Initial Seed &amp; SMP 1 Dawe 2026/2027 Calendar Framework
              </strong>
              <span className="text-[12px] text-[#737373]">
                Automatically populates 15 Categories, 10 Color Themes, 14 Format Presets, 16 Sample
                Templates, 4 Template Packs, and the July–June Academic Event Calendar.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={setupMutation.isPending}
            className="ds-btn-primary min-h-[40px] w-full"
          >
            <CheckCircle2 className="h-4 w-4" />
            {setupMutation.isPending ? "Initializing D1 Database..." : "Activate SPENSADA HUB Now"}
          </button>
        </form>
      </div>
    </div>
  );
}
