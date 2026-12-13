import { useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, Copy, Download, Palette, Type } from "lucide-react";
import { useState } from "react";
import type { SchoolPublicBrand } from "../../shared/types/api";
import { PageHeader, SectionHeader } from "../components/ui/ConsolePrimitives";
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
    return <div className="h-96 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />;
  }

  const { brand, assets, themes } = data;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="DESIGN SYSTEM / BRAND KIT"
        title={`Identitas Visual & Brand Kit ${brand.schoolName}`}
        description="Gunakan logo resmi, spesifikasi kode warna, tipografi, dan elemen grafis di bawah ini agar seluruh publikasi sekolah tetap konsisten dan berstandar resmi."
      />

      {/* Official Publication Channels */}
      <section className="space-y-3">
        <SectionHeader
          title="Kanal Publikasi & Media Sosial Resmi"
          description="Salin handle atau tagar resmi berikut setiap kali memublikasikan desain sekolah."
        />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="ds-panel flex flex-col justify-between p-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                Instagram Resmi
              </p>
              <p className="mt-1 font-mono text-[16px] font-semibold text-[#0A0A0A]">
                {brand.instagramHandle || "@smp1dawe"}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11.5px] text-[#525252]">
                {brand.instagramUrl || "https://www.instagram.com/smp1dawe/"}
              </p>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => copyHex(brand.instagramHandle || "@smp1dawe")}
                className="ds-btn-secondary min-h-[32px] flex-1 px-2.5 text-[12px]"
              >
                {copiedHex === (brand.instagramHandle || "@smp1dawe") ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Salin Handle
              </button>
              <a
                href={brand.instagramUrl || "https://www.instagram.com/smp1dawe/"}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-primary min-h-[32px] flex-1 px-2.5 text-[12px]"
              >
                Buka Instagram ↗
              </a>
            </div>
          </div>

          <div className="ds-panel flex flex-col justify-between p-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                Website Resmi Sekolah
              </p>
              <p className="mt-1 truncate font-mono text-[14px] font-semibold text-[#0A0A0A]">
                {brand.websiteUrl || "https://smp1dawekudus.sch.id"}
              </p>
              <p className="mt-0.5 text-[12px] text-[#525252]">{brand.schoolName}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <a
                href={brand.websiteUrl || "https://smp1dawekudus.sch.id"}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-secondary min-h-[32px] w-full px-2.5 text-[12px]"
              >
                Buka Website ↗
              </a>
            </div>
          </div>

          <div className="ds-panel flex flex-col justify-between p-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                Hashtag Wajib Publikasi
              </p>
              <p className="mt-1 font-mono text-[12.5px] leading-relaxed font-semibold text-[#0A0A0A]">
                {brand.officialHashtags}
              </p>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => copyHex(brand.officialHashtags)}
                className="ds-btn-secondary min-h-[32px] w-full px-2.5 text-[12px]"
              >
                {copiedHex === brand.officialHashtags ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Salin Semua Hashtag
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Logo & Downloadable Graphic Assets */}
      <section className="space-y-3">
        <SectionHeader
          title="Logo & Elemen Grafis Resmi"
          description="Seluruh aset di bagian ini disanitasi otomatis dan diizinkan untuk diunduh."
        />
        <div className="grid gap-4 md:grid-cols-3">
          {assets.map((asset) => (
            <div key={asset.id} className="ds-panel flex flex-col justify-between p-4">
              <div>
                <div className="flex h-36 items-center justify-center rounded border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                  {asset.previewUrl ? (
                    <img
                      src={asset.previewUrl}
                      alt={asset.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : null}
                </div>
                <p className="mt-3 font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                  {asset.category}
                </p>
                <h3 className="mt-0.5 text-[14.5px] font-semibold text-[#0A0A0A]">{asset.title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#525252]">
                  {asset.description}
                </p>
              </div>
              {asset.downloadUrl ? (
                <a href={asset.downloadUrl} className="ds-btn-primary mt-4 w-full text-[12.5px]">
                  <Download className="h-3.5 w-3.5" /> Unduh Aset Resmi
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* Monochrome Spec Table for Color Codes (No Colored Swatches) */}
      <section className="space-y-3">
        <SectionHeader
          title="Spesifikasi Token Warna Publikasi (HEX Registry)"
          description="Klik kode HEX untuk menyalin ke clipboard dan langsung menempelkannya di Canva."
        />

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              label: "Primary Identity Token",
              role: "Identitas Utama Sekolah",
              hex: brand.primaryColorHex,
            },
            {
              label: "Secondary Token",
              role: "Sub-judul & Aksen Pendukung",
              hex: brand.secondaryColorHex,
            },
            {
              label: "Accent Token",
              role: "Penanda Highlight & Penghargaan",
              hex: brand.accentColorHex,
            },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => copyHex(c.hex)}
              className="ds-card-hover flex items-center justify-between gap-3 p-4 text-left"
            >
              <div className="min-w-0">
                <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                  {c.label}
                </p>
                <p className="mt-0.5 text-[13px] font-medium text-[#262626]">{c.role}</p>
                <p className="mt-1.5 font-mono text-[16px] font-semibold text-[#0A0A0A]">{c.hex}</p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#E0E0E0] bg-[#FAFAFA] text-[#0A0A0A]">
                {copiedHex === c.hex ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </span>
            </button>
          ))}
        </div>

        <div className="ds-panel overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5">
            <Palette className="h-3.5 w-3.5 text-[#0A0A0A]" />
            <span className="font-mono text-[11px] font-semibold text-[#404040] uppercase">
              10 Tema Fleksibel Konten Canva (Klik HEX untuk Salin)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Nama Tema</th>
                  <th>Kegunaan</th>
                  <th>Primer</th>
                  <th>Sekunder</th>
                  <th>Aksen</th>
                </tr>
              </thead>
              <tbody>
                {themes.map((th) => (
                  <tr key={th.id}>
                    <td className="font-semibold text-[#0A0A0A]">{th.name}</td>
                    <td className="text-[12.5px] text-[#525252]">{th.usageHint}</td>
                    {[th.primaryHex, th.secondaryHex, th.accentHex].map((hex) => (
                      <td key={`${th.id}-${hex}`}>
                        <button
                          type="button"
                          onClick={() => copyHex(hex)}
                          className="ds-code inline-flex items-center gap-1.5 transition-colors hover:border-[#0A0A0A] hover:bg-white"
                          title={`Salin ${hex}`}
                        >
                          <span>{hex}</span>
                          {copiedHex === hex ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3 text-[#737373]" />
                          )}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Typography & Rules */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="ds-panel space-y-3 p-5">
          <div className="flex items-center gap-2 border-b border-[#EDEDED] pb-2.5">
            <Type className="h-4 w-4 text-[#0A0A0A]" />
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">Tipografi Resmi</h2>
          </div>
          <div className="space-y-2.5">
            <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3.5">
              <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                Heading
              </p>
              <p className="mt-1 text-[17px] font-semibold text-[#0A0A0A]">{brand.headingFont}</p>
            </div>
            <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3.5">
              <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                Body Text
              </p>
              <p className="mt-1 text-[13.5px] font-medium text-[#262626]">{brand.bodyFont}</p>
            </div>
            <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3.5">
              <p className="font-mono text-[10.5px] font-semibold text-[#737373] uppercase">
                Caption &amp; Hashtag
              </p>
              <p className="mt-1 font-mono text-[11.5px] font-semibold tracking-wider text-[#262626] uppercase">
                {brand.captionFont}
              </p>
              <p className="mt-1.5 font-mono text-[12.5px] font-semibold text-[#0A0A0A]">
                {brand.officialHashtags}
              </p>
            </div>
          </div>
        </div>

        <div className="ds-panel space-y-3 p-5">
          <div className="border-b border-[#EDEDED] pb-2.5">
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
              Aturan Penggunaan Identitas
            </h2>
          </div>
          <ul className="space-y-2">
            {brand.brandRules.map((rule, idx) => (
              <li
                key={rule}
                className="flex items-start gap-2.5 rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-[13px] text-[#262626]"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#0A0A0A] font-mono text-[10px] font-semibold text-white">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="flex-1">{rule}</span>
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#525252]" />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
