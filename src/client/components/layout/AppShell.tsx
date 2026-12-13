import { useMutation, useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCheck,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  FolderKanban,
  Heart,
  Home,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { ROLE_LABELS } from "../../../shared/constants/school";
import { formatWibDate } from "../../../shared/lib/wib";
import { apiRequest, queryClient } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";
import { useRouter } from "../../lib/router";
import { Modal } from "../ui/Modal";
import { RoleBadge } from "../ui/StatusBadge";
import { useToast } from "../ui/ToastProvider";
import { CommandPalette } from "./CommandPalette";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  linkPath: string;
  isRead: boolean;
  createdAt: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: typeof Home;
  badge?: number;
  matchPrefix?: boolean;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, brand, taxonomies, selectedYearId, setSelectedYearId, logout } = useAppSession();
  const { pathname, navigate } = useRouter();
  const { toast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      apiRequest<{ unreadCount: number; items: NotificationItem[] }>("/api/notifications"),
    refetchInterval: 90_000,
  });

  const { data: myTasksBadge } = useQuery({
    queryKey: ["my-tasks-badge", selectedYearId],
    queryFn: () =>
      apiRequest<Array<{ status: string }>>(
        `/api/tasks?mine=1&academicYearId=${encodeURIComponent(selectedYearId)}`,
      ),
    enabled: Boolean(selectedYearId),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/notifications/${id}/read`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiRequest("/api/notifications/read-all", { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const changePwMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: currentPassword || undefined,
          newPassword,
        }),
      }),
    onSuccess: () => {
      toast("success", "Password berhasil diperbarui.");
      setPasswordModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
    },
    onError: (err: Error) => {
      toast("error", "Gagal mengubah password", err.message);
    },
  });

  const activeMyTaskCount =
    myTasksBadge?.filter((t) => t.status !== "done" && t.status !== "cancelled").length ?? 0;

  const isManager = user?.role === "super_admin" || user?.role === "coordinator";
  const isSuperAdmin = user?.role === "super_admin";

  const portalNav: NavItem[] = [
    { label: "Beranda", href: "/", icon: Home },
    { label: "Katalog Template", href: "/templates", icon: LayoutGrid, matchPrefix: true },
    { label: "Template Packs", href: "/packs", icon: Layers, matchPrefix: true },
    { label: "Kegiatan Sekolah", href: "/events", icon: CalendarDays, matchPrefix: true },
    { label: "Kalender Akademik", href: "/calendar", icon: Calendar },
    {
      label: "Tugas Desain Saya",
      href: "/my-tasks",
      icon: CheckSquare,
      badge: activeMyTaskCount > 0 ? activeMyTaskCount : undefined,
    },
    { label: "Favorit Saya", href: "/favorites", icon: Heart },
    { label: "Brand Kit", href: "/brand-kit", icon: Palette },
    { label: "Panduan & Request", href: "/guide", icon: BookOpen },
  ];

  const managementNav: NavItem[] = isManager
    ? [
        { label: "Dashboard Publikasi", href: "/admin", icon: BarChart3 },
        { label: "Kelola Template & Pack", href: "/admin/templates", icon: FolderKanban },
        { label: "Kelola Kegiatan & Tugas", href: "/admin/tasks", icon: CheckSquare },
        { label: "Request Guru", href: "/admin/requests", icon: Inbox },
        { label: "Master & Tahun Ajaran", href: "/admin/taxonomies", icon: Layers },
        { label: "Laporan & Portofolio", href: "/admin/reports", icon: FileBarChart2 },
      ]
    : [];

  const adminNav: NavItem[] = isSuperAdmin
    ? [
        { label: "Pengguna & Import CSV", href: "/admin/users", icon: Users },
        { label: "Pengaturan & Backup", href: "/admin/settings", icon: Settings },
      ]
    : [];

  const isActive = (item: NavItem) => {
    if (item.href === "/") return pathname === "/";
    if (item.href === "/admin") return pathname === "/admin";
    if (item.matchPrefix) return pathname === item.href || pathname.startsWith(`${item.href}/`);
    return pathname === item.href;
  };

  const handleNavClick = (href: string) => {
    setMobileDrawerOpen(false);
    navigate(href);
  };

  const logoSrc = brand?.logoAssetId
    ? `/api/assets/${brand.logoAssetId}`
    : "/icons/logo-spensada.svg";

  const renderNavGroup = (title: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        {!collapsed ? (
          <p className="px-3 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            {title}
          </p>
        ) : null}
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => handleNavClick(item.href)}
              title={collapsed ? item.label : undefined}
              className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                active
                  ? "bg-[#0F2942] text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
              } ${collapsed ? "justify-center px-2" : ""}`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${active ? "text-amber-300" : "text-slate-500"}`}
              />
              {!collapsed ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : null}
              {!collapsed && item.badge !== undefined ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    active ? "bg-white/20 text-white" : "bg-blue-100 text-blue-800"
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Unified Collapsible Left Sidebar */}
      <aside
        className={`no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:flex ${
          collapsed ? "w-[76px]" : "w-[268px]"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-200 px-3.5">
          <button
            type="button"
            onClick={() => handleNavClick("/")}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <img
              src={logoSrc}
              alt="Logo SMP Negeri 1 Dawe"
              className="h-9 w-9 shrink-0 rounded-xl object-contain"
            />
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold tracking-tight text-[#0F2942]">
                  {brand?.appTitle ?? "SPENSADA HUB"}
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">SMP Negeri 1 Dawe</p>
              </div>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {renderNavGroup("Portal & Publikasi", portalNav)}
          {renderNavGroup("Manajemen Publikasi", managementNav)}
          {renderNavGroup("Sistem Sekolah", adminNav)}
        </nav>

        <div className="border-t border-slate-200 p-3">
          {!collapsed && user ? (
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
                <RoleBadge role={user.role} />
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <KeyRound className="h-3.5 w-3.5" /> Sandi
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" /> Keluar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => logout()}
              title="Keluar"
              className="flex h-10 w-full items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2.5">
                <img src={logoSrc} alt="Logo" className="h-9 w-9 rounded-xl object-contain" />
                <div>
                  <p className="text-sm font-extrabold text-[#0F2942]">
                    {brand?.appTitle ?? "SPENSADA HUB"}
                  </p>
                  <p className="text-[11px] text-slate-500">SMP Negeri 1 Dawe</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto p-3">
              {renderNavGroup("Portal & Publikasi", portalNav)}
              {renderNavGroup("Manajemen Publikasi", managementNav)}
              {renderNavGroup("Sistem Sekolah", adminNav)}
            </nav>
            {user ? (
              <div className="border-t border-slate-200 p-3 space-y-2">
                <div className="text-xs text-slate-600">
                  Masuk sebagai <strong className="text-slate-900">{user.name}</strong> (
                  {ROLE_LABELS[user.role]})
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setPasswordModalOpen(true);
                    }}
                    className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700"
                  >
                    Ubah Sandi
                  </button>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="flex-1 rounded-xl bg-rose-50 py-2 text-xs font-semibold text-rose-700"
                  >
                    Keluar
                  </button>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-full max-w-md items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-500 transition hover:border-slate-300 hover:bg-white"
            >
              <span className="flex min-w-0 items-center gap-2 truncate">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">Cari template, kegiatan, atau kode TPL-DAWE...</span>
              </span>
              <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-500 sm:inline">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {taxonomies?.academicYears.length ? (
              <select
                aria-label="Pilih Tahun Ajaran"
                value={selectedYearId}
                onChange={(e) => setSelectedYearId(e.target.value)}
                className="hidden h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 focus:border-[#0F2942] focus:outline-none sm:block"
              >
                {taxonomies.academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    TA {y.name} {y.isActive ? "(Aktif)" : ""}
                  </option>
                ))}
              </select>
            ) : null}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                aria-label="Notifikasi"
              >
                <Bell className="h-5 w-5" />
                {(notifData?.unreadCount ?? 0) > 0 ? (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
                    {notifData?.unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                      <p className="text-sm font-bold text-slate-900">Notifikasi & Pengingat</p>
                      {(notifData?.unreadCount ?? 0) > 0 ? (
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" /> Tandai dibaca
                        </button>
                      ) : null}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {!notifData?.items.length ? (
                        <p className="p-6 text-center text-sm text-slate-500">
                          Belum ada notifikasi baru.
                        </p>
                      ) : (
                        notifData.items.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markReadMutation.mutate(n.id);
                              setNotifOpen(false);
                              navigate(n.linkPath || "/");
                            }}
                            className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                              n.isRead ? "bg-white" : "bg-blue-50/50"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                              {!n.isRead ? (
                                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600">{n.body}</p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {formatWibDate(n.createdAt, "datetime")}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        {/* Slow / Offline Connection Banner */}
        {!isOnline ? (
          <div className="no-print flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
            <WifiOff className="h-4 w-4" />
            Koneksi internet sedang terputus. Menampilkan data cache terakhir yang tersimpan.
          </div>
        ) : null}

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 lg:px-8 lg:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar (PWA friendly) */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-sm lg:hidden">
          {[
            { label: "Beranda", href: "/", icon: Home },
            { label: "Template", href: "/templates", icon: LayoutGrid },
            { label: "Kalender", href: "/calendar", icon: Calendar },
            { label: "Tugas", href: "/my-tasks", icon: CheckSquare, badge: activeMyTaskCount },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            return (
              <button
                key={tab.href}
                type="button"
                onClick={() => navigate(tab.href)}
                className={`relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold ${
                  active ? "text-[#0F2942]" : "text-slate-500"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute top-1 right-4 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] text-white">
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Change Password Modal */}
      <Modal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Ubah Password Akun"
        subtitle={user?.email}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            changePwMutation.mutate();
          }}
          className="space-y-4"
        >
          {user?.hasPassword ? (
            <div>
              <label className="block text-sm font-semibold text-slate-700">Password Lama</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          ) : null}
          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Password Baru (min. 8 karakter)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(false)}
              className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={changePwMutation.isPending}
              className="min-h-[42px] rounded-xl bg-[#0F2942] px-5 text-sm font-semibold text-white hover:bg-[#163A5F]"
            >
              {changePwMutation.isPending ? "Menyimpan..." : "Simpan Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BackButton({ to, label = "Kembali" }: { to: string; label?: string }) {
  const { navigate } = useRouter();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className="no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
    >
      <ChevronLeft className="h-4 w-4" />
      {label}
    </button>
  );
}

export function Breadcrumb({ items }: { items: Array<{ label: string; to?: string }> }) {
  const { navigate } = useRouter();
  return (
    <nav className="no-print flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
      {items.map((item, idx) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-slate-400" /> : null}
          {item.to ? (
            <button
              type="button"
              onClick={() => navigate(item.to!)}
              className="font-medium text-slate-600 hover:text-[#0F2942] hover:underline"
            >
              {item.label}
            </button>
          ) : (
            <span className="font-semibold text-slate-900">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
