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
  google_not_configured: "Google sign-in is not yet enabled on this Cloudflare Workers server.",
  not_whitelisted:
    "Your Google email is not registered on the SMP Negeri 1 Dawe whitelist. Contact the Super Admin or Publication Team.",
  oauth_state_invalid: "Google login session expired. Please try again.",
  google_email_unverified: "Your Google email is not verified.",
};

export function LoginPage() {
  const { authStatus, refreshAuth } = useAppSession();
  const { searchParams, navigate } = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(() => {
    const errCode = searchParams.get("error");
    return errCode ? (OAUTH_ERROR_MESSAGES[errCode] ?? "Failed to sign in with Google.") : null;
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
    <div className="flex min-h-screen flex-col justify-center bg-[#FAFAFA] p-4 sm:p-6">
      <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-lg border border-[#D4D4D4] bg-white shadow-sm md:grid-cols-12">
        {/* Left Enterprise Console Info Panel */}
        <div className="flex flex-col justify-between bg-[#0A0A0A] p-8 text-white md:col-span-5">
          <div>
            <div className="flex items-center gap-3 border-b border-[#262626] pb-5">
              <img
                src={logoSrc}
                alt="SMP Negeri 1 Dawe Logo"
                className="h-10 w-10 rounded-md border border-[#262626] bg-[#171717] object-contain p-1"
              />
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold tracking-tight text-white">
                  {brand?.appTitle ?? "SPENSADA HUB"}
                </p>
                <p className="truncate font-mono text-[10.5px] text-[#A3A3A3] uppercase">
                  {brand?.tagline ?? "Design. Organize. Publish."}
                </p>
              </div>
            </div>

            <p className="mt-6 font-mono text-[10.5px] tracking-[0.08em] text-[#A3A3A3] uppercase">
              INTERNAL PORTAL · SMPN 1 DAWE KUDUS
            </p>
            <h1 className="mt-2 text-[22px] leading-snug font-semibold tracking-tight text-white">
              Official Design &amp; Publication Hub of{" "}
              {brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-[#D4D4D4]">
              Centralized access to official Canva template catalogs, Brand Guidelines
              specifications, annual agenda calendar, and PIC publication monitoring.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 border-t border-[#262626] pt-4 text-[12px]">
            <p className="font-mono text-[10.5px] tracking-[0.06em] text-[#A3A3A3] uppercase">
              RUNTIME: CLOUDFLARE WORKERS · D1 · R2
            </p>
            <div className="rounded-md border border-[#262626] bg-[#141414] p-3">
              <p className="font-mono text-[10.5px] font-semibold text-white uppercase">
                PRIMA Motto
              </p>
              <p className="mt-0.5 text-[12px] text-[#D4D4D4]">
                {brand?.motto ?? "Smart, Religious, Innovative, Progressive, and Serene (PRIMA)"}
              </p>
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="flex flex-col justify-center p-7 md:col-span-7 md:p-10">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-[#737373] uppercase">
            <Lock className="h-3.5 w-3.5 text-[#0A0A0A]" /> Private Portal Authentication
          </div>
          <h2 className="mt-1.5 text-[20px] font-semibold tracking-tight text-[#0A0A0A]">
            Sign in to SPENSADA HUB
          </h2>
          <p className="mt-1 text-[13px] text-[#525252]">
            Use your school or personal email registered on the Admin whitelist.
          </p>

          {errorMsg ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#0A0A0A] border-l-[3px] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-[#0A0A0A]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0A0A0A]" />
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
              <label className="ds-label">Email or Username</label>
              <input
                type="text"
                required
                autoComplete="username"
                placeholder="name@smp.belajar.id or username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="ds-input min-h-[40px]"
              />
            </div>

            <div>
              <label className="ds-label">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ds-input min-h-[40px]"
              />
            </div>

            {siteKey ? <div ref={turnstileRef} className="pt-1" /> : null}

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="ds-btn-primary min-h-[40px] w-full"
            >
              <LogIn className="h-4 w-4" />
              {loginMutation.isPending ? "Verifying..." : "Sign in to Portal"}
            </button>
          </form>

          {authStatus?.googleEnabled ? (
            <div className="mt-4">
              <div className="relative my-4 flex items-center justify-center">
                <span className="h-px w-full bg-[#E5E5E5]" />
                <span className="bg-white px-3 font-mono text-[11px] font-medium text-[#737373]">
                  OR
                </span>
                <span className="h-px w-full bg-[#E5E5E5]" />
              </div>
              <a
                href="/api/auth/google/start"
                className="ds-btn-secondary min-h-[40px] w-full font-semibold"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                Sign in with Google (@belajar.id / Gmail)
              </a>
            </div>
          ) : null}

          <p className="mt-6 text-center text-[12px] text-[#737373]">
            Forgot your password or need access? Contact{" "}
            <strong className="font-semibold text-[#0A0A0A]">
              Publication Admin / SMP 1 Dawe IT Team
            </strong>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
