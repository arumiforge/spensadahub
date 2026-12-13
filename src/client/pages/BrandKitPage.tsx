import { useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, Copy, Download, Palette, ShieldCheck, Type } from "lucide-react";
import { useState } from "react";
import type { SchoolPublicBrand } from "../../shared/types/api";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest } from "../lib/api";

interface BrandPayload {
  brand: SchoolPublicBrand;
  assets: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    previewUrl: string | null;
    downloadUrl: string | null;
    downloadable: boolean;
  }>;
  themes: Array<{
    id: string;
    name: string;
    slug: string;
    primaryHex: string;
    secondaryHex: string;
    accentHex: string;
    bgSoftHex: string;
    usageHint: string;
  }>;
}

export function BrandKitPage() {
  const { toast } = useToast();
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["brand-kit"],
    queryFn: () => apiRequest<BrandPayload>("/api/brand"),
  });

  const copyHex = async (hex: string) => {
    await navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    toast("success", `Kode warna ${hex} disalin.`);
    window.setTimeout(() => setCopiedHex(null), 1600);
  };

  if (isLoading || !data) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />;
  }

  const { brand, assets, themes } = data;

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
          <ShieldCheck className="h-3.5 w-3.5" /> Brand Guidelines Resmi
        </div>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Identitas Visual &amp; Brand Kit {brand.schoolName}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Gunakan logo resmi, palet warna, tipografi, dan elemen grafis di bawah ini agar seluruh
          publikasi sekolah tetap konsisten dan berwibawa meskipun dikerjakan oleh banyak guru.
        </p>
      </div>

      {/* Logo & Downloadable Graphic Assets */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900">Logo &amp; Elemen Grafis Resmi</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex h-36 items-center justify-center rounded-xl border border-slate-100 bg-slate-50 p-4">
                  {asset.previewUrl ? (
                    <img
                      src={asset.previewUrl}
                      alt={asset.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : null}
                </div>
                <p className="mt-3 text-xs font-bold text-[#1D4ED8] uppercase">{asset.category}</p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">{asset.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{asset.description}</p>
              </div>
              {asset.downloadUrl ? (
                <a
                  href={asset.downloadUrl}
                  className="mt-4 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
                >
                  <Download className="h-4 w-4" /> Unduh Aset Resmi
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* Primary School Colors + 10 Flexible Themes */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-[#0F2942]" />
          <h2 className="text-xl font-extrabold text-slate-900">
            Sistem Warna (Core Identity + 10 Tema Fleksibel)
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Primary Color (Institutional Navy)", hex: brand.primaryColorHex },
            { label: "Secondary Color (Academic Blue)", hex: brand.secondaryColorHex },
            { label: "Accent Color (Achievement Gold)", hex: brand.accentColorHex },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => copyHex(c.hex)}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 hover:shadow-xs"
            >
              <span
                className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 shadow-inner"
                style={{ backgroundColor: c.hex }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-base font-extrabold text-slate-900">
                  {c.hex}
                  {copiedHex === c.hex ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {themes.map((th) => (
            <div
              key={th.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <h3 className="text-sm font-extrabold text-slate-900">{th.name}</h3>
              <p className="mt-0.5 text-xs text-slate-500">{th.usageHint}</p>
              <div className="mt-3 flex gap-1.5">
                {[th.primaryHex, th.secondaryHex, th.accentHex].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => copyHex(hex)}
                    title={`Salin ${hex}`}
                    className="group flex flex-1 flex-col items-center gap-1"
                  >
                    <span
                      className="h-8 w-full rounded-lg border border-slate-200 transition group-hover:scale-105"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="font-mono text-[10px] font-semibold text-slate-600">
                      {hex}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Typography & Rules */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <Type className="h-5 w-5 text-[#0F2942]" />
            <h2 className="text-lg font-extrabold text-slate-900">Tipografi Resmi</h2>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-500 uppercase">Heading</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{brand.headingFont}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-500 uppercase">Body Text</p>
              <p className="mt-1 text-sm font-medium text-slate-800">{brand.bodyFont}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-500 uppercase">Caption &amp; Hashtag</p>
              <p className="mt-1 text-xs font-bold tracking-wider text-slate-700 uppercase">
                {brand.captionFont}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#1D4ED8]">
                {brand.officialHashtags}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">Aturan Penggunaan Identitas</h2>
          <ul className="space-y-2.5">
            {brand.brandRules.map((rule) => (
              <li
                key={rule}
                className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
