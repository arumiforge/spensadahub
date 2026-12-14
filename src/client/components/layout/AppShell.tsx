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
      toast("success", "Password updated successfully.");
      setPasswordModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
    },
    onError: (err: Error) => {
      toast("error", "Failed to update password", err.message);
    },
  });

  const activeMyTaskCount =
    myTasksBadge?.filter((t) => t.status !== "done" && t.status !== "cancelled").length ?? 0;

  const isManager = user?.role === "super_admin" || user?.role === "coordinator";
  const isSuperAdmin = user?.role === "super_admin";

  const portalNav: NavItem[] = [
    { label: "Overview", href: "/", icon: Home },
    { label: "Template Catalog", href: "/templates", icon: LayoutGrid, matchPrefix: true },
    { label: "Template Packs", href: "/packs", icon: Layers, matchPrefix: true },
    { label: "School Events", href: "/events", icon: CalendarDays, matchPrefix: true },
    { label: "Academic Calendar", href: "/calendar", icon: Calendar },
    {
      label: "My Design Tasks",
      href: "/my-tasks",
      icon: CheckSquare,
      badge: activeMyTaskCount > 0 ? activeMyTaskCount : undefined,
    },
    { label: "My Favorites", href: "/favorites", icon: Heart },
    { label: "Brand Kit", href: "/brand-kit", icon: Palette },
    { label: "Guide & Requests", href: "/guide", icon: BookOpen },
  ];

  const managementNav: NavItem[] = isManager
    ? [
        { label: "Publication Dashboard", href: "/admin", icon: BarChart3 },
        { label: "Manage Templates & Packs", href: "/admin/templates", icon: FolderKanban },
        { label: "Manage Events & Tasks", href: "/admin/tasks", icon: CheckSquare },
        { label: "Teacher Requests", href: "/admin/requests", icon: Inbox },
        { label: "Taxonomies & Academic Years", href: "/admin/taxonomies", icon: Layers },
        { label: "Reports & Portfolio", href: "/admin/reports", icon: FileBarChart2 },
      ]
    : [];

  const adminNav: NavItem[] = isSuperAdmin
    ? [
        { label: "Users & CSV Import", href: "/admin/users", icon: Users },
        { label: "Settings & Backup", href: "/admin/settings", icon: Settings },
      ]
    : [];

  const isActive = (item: NavItem) => {
    if (item.href === "/") return pathname === "/";
    if (item.href === "/admin") return pathname === "/admin";
    if (item.matchPrefix) return pathname === item.href || pathname.startsWith(`${item.href}/`);
    return pathname === item.href;
  };

  const allNavItems = [...portalNav, ...managementNav, ...adminNav];
  const activeSectionLabel = allNavItems.find((item) => isActive(item))?.label ?? "Console";

  const handleNavClick = (href: string) => {
    setMobileDrawerOpen(false);
    navigate(href);
  };

  const logoSrc = brand?.logoAssetId
    ? `/api/assets/${brand.logoAssetId}`
    : "/icons/logo-spensada.svg";

  const userInitials = (user?.name ?? "SP")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const renderNavGroup = (title: string, items: NavItem[], forceExpanded = false) => {
    if (items.length === 0) return null;
    const isMini = collapsed && !forceExpanded;
    return (
      <div className="space-y-0.5">
        {!isMini ? (
          <p className="px-2.5 pb-1 font-mono text-[10.5px] font-semibold tracking-[0.07em] text-[#737373] uppercase">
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
              title={isMini ? item.label : undefined}
              className={`flex min-h-[34px] w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                active
                  ? "bg-[#F2F2F2] font-semibold text-[#0A0A0A] shadow-[inset_2px_0_0_#0A0A0A]"
                  : "font-medium text-[#404040] hover:bg-[#F7F7F7] hover:text-[#0A0A0A]"
              } ${isMini ? "justify-center px-1.5" : ""}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${active ? "text-[#0A0A0A]" : "text-[#737373]"}`}
              />
              {!isMini ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : null}
              {!isMini && item.badge !== undefined ? (
                <span className="rounded bg-[#0A0A0A] px-1.5 py-0.5 font-mono text-[10.5px] leading-none font-medium text-white">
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
    <div className="flex min-h-screen bg-[#FAFAFA] text-[#0A0A0A]">
      {/* Desktop Unified Collapsible Console Sidebar */}
      <aside
        className={`no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#E0E0E0] bg-white transition-all duration-150 lg:flex ${
          collapsed ? "w-[60px]" : "w-[248px]"
        }`}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-[#E0E0E0] px-3">
          <button
            type="button"
            onClick={() => handleNavClick("/")}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <img
              src={logoSrc}
              alt="SMP Negeri 1 Dawe Logo"
              className="h-7 w-7 shrink-0 rounded-md border border-[#E0E0E0] object-contain"
            />
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold tracking-tight text-[#0A0A0A]">
                  {brand?.appTitle ?? "SPENSADA HUB"}
                </p>
                <p className="truncate text-[11px] font-medium text-[#737373]">SMPN 1 Dawe Kudus</p>
              </div>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#737373] transition-colors hover:bg-[#F2F2F2] hover:text-[#0A0A0A]"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3.5">
          {renderNavGroup("Portal & Catalog", portalNav)}
          {renderNavGroup("Publication Operations", managementNav)}
          {renderNavGroup("Administration", adminNav)}
        </nav>

        <div className="border-t border-[#E0E0E0] p-2.5">
          {!collapsed && user ? (
            <div className="rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-2.5">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#0A0A0A] font-mono text-[11px] font-semibold text-white">
                  {userInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[#0A0A0A]">{user.name}</p>
                  <p className="truncate font-mono text-[10.5px] text-[#737373]">{user.email}</p>
                </div>
              </div>
              <div className="mt-2">
                <RoleBadge role={user.role} />
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(true)}
                  className="ds-btn-secondary min-h-[30px] flex-1 px-2 text-[12px]"
                >
                  <KeyRound className="h-3 w-3" /> Password
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="ds-btn-secondary min-h-[30px] flex-1 px-2 text-[12px]"
                >
                  <LogOut className="h-3 w-3" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => logout()}
              title="Sign Out"
              className="flex h-9 w-full items-center justify-center rounded-md text-[#525252] transition-colors hover:bg-[#F2F2F2] hover:text-[#0A0A0A]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#D4D4D4] bg-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[#E0E0E0] px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoSrc}
                  alt="Logo"
                  className="h-7 w-7 rounded-md border border-[#E0E0E0] object-contain"
                />
                <div>
                  <p className="text-[13.5px] font-bold text-[#0A0A0A]">
                    {brand?.appTitle ?? "SPENSADA HUB"}
                  </p>
                  <p className="text-[11px] text-[#737373]">SMP Negeri 1 Dawe</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#525252] hover:bg-[#F2F2F2]"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto p-3">
              {renderNavGroup("Portal & Catalog", portalNav, true)}
              {renderNavGroup("Publication Operations", managementNav, true)}
              {renderNavGroup("Administration", adminNav, true)}
            </nav>
            {user ? (
              <div className="space-y-2 border-t border-[#E0E0E0] bg-[#FAFAFA] p-3">
                <div className="text-[12px] text-[#525252]">
                  Signed in as <strong className="text-[#0A0A0A]">{user.name}</strong> (
                  {ROLE_LABELS[user.role]})
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setPasswordModalOpen(true);
                    }}
                    className="ds-btn-secondary flex-1 text-[12px]"
                  >
                    Change Password
                  </button>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="ds-btn-primary flex-1 text-[12px]"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Enterprise Console Topbar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E0E0E0] bg-white px-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#D4D4D4] text-[#0A0A0A] hover:bg-[#F5F5F5] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden items-center gap-1.5 text-[12.5px] whitespace-nowrap md:flex">
              <span className="font-mono text-[11.5px] font-medium text-[#737373]">SMPN1DAWE</span>
              <span className="text-[#BDBDBD]">/</span>
              <span className="font-semibold text-[#0A0A0A]">{activeSectionLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-full max-w-md items-center justify-between gap-2 rounded-md border border-[#D4D4D4] bg-[#FAFAFA] px-3 text-[13px] text-[#737373] transition-colors hover:border-[#0A0A0A] hover:bg-white"
            >
              <span className="flex min-w-0 items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#737373]" />
                <span className="truncate">Search resources, TPL-DAWE codes, events...</span>
              </span>
              <kbd className="ds-kbd hidden shrink-0 sm:inline">Ctrl K</kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={brand?.instagramUrl || "https://www.instagram.com/smp1dawe/"}
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn-secondary hidden min-h-[36px] px-2.5 font-mono text-[11.5px] lg:inline-flex"
              title="Official Instagram of SMP Negeri 1 Dawe Kudus"
            >
              {brand?.instagramHandle || "@smp1dawe"} ↗
            </a>

            <span className="hidden h-9 items-center gap-1.5 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] px-2.5 font-mono text-[11px] font-medium text-[#404040] xl:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0A0A0A]" />
              WIB · WORKERD
            </span>

            {taxonomies?.academicYears.length ? (
              <select
                aria-label="Select Academic Year"
                value={selectedYearId}
                onChange={(e) => setSelectedYearId(e.target.value)}
                className="ds-select hidden min-h-[36px] w-auto px-2.5 text-[12.5px] font-medium sm:block"
              >
                {taxonomies.academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    AY {y.name} {y.isActive ? "(Active)" : ""}
                  </option>
                ))}
              </select>
            ) : null}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D4D4] bg-white text-[#0A0A0A] transition-colors hover:bg-[#F5F5F5]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {(notifData?.unreadCount ?? 0) > 0 ? (
                  <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded bg-[#0A0A0A] px-1 font-mono text-[10px] font-semibold text-white">
                    {notifData?.unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-[#D4D4D4] bg-white shadow-xl sm:w-96">
                    <div className="flex items-center justify-between border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5">
                      <p className="text-[13px] font-semibold text-[#0A0A0A]">
                        Notifications &amp; Reminders
                      </p>
                      {(notifData?.unreadCount ?? 0) > 0 ? (
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0A0A0A] underline-offset-2 hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                        </button>
                      ) : null}
                    </div>
                    <div className="max-h-80 divide-y divide-[#EDEDED] overflow-y-auto">
                      {!notifData?.items.length ? (
                        <p className="p-6 text-center text-[13px] text-[#737373]">
                          No new notifications yet.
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
                            className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#F5F5F5] ${
                              n.isRead ? "bg-white" : "border-l-2 border-l-[#0A0A0A] bg-[#FAFAFA]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[13px] font-semibold text-[#0A0A0A]">{n.title}</p>
                              {!n.isRead ? (
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A0A0A]" />
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-[12px] text-[#525252]">{n.body}</p>
                            <p className="mt-1 font-mono text-[11px] text-[#737373]">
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

        {/* Offline Connection Banner */}
        {!isOnline ? (
          <div className="no-print flex items-center justify-center gap-2 border-b border-[#262626] bg-[#0A0A0A] px-4 py-2 text-[12px] font-medium text-white">
            <WifiOff className="h-3.5 w-3.5" />
            Internet connection lost. Showing last cached data.
          </div>
        ) : null}

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 lg:px-8 lg:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar (PWA friendly) */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#E0E0E0] bg-white px-2 py-1 lg:hidden">
          {[
            { label: "Overview", href: "/", icon: Home },
            { label: "Templates", href: "/templates", icon: LayoutGrid },
            { label: "Calendar", href: "/calendar", icon: Calendar },
            { label: "Tasks", href: "/my-tasks", icon: CheckSquare, badge: activeMyTaskCount },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            return (
              <button
                key={tab.href}
                type="button"
                onClick={() => navigate(tab.href)}
                className={`relative flex min-h-[42px] flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] ${
                  active ? "font-semibold text-[#0A0A0A]" : "font-medium text-[#737373]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute top-1 right-4 flex h-4 min-w-[16px] items-center justify-center rounded bg-[#0A0A0A] px-1 font-mono text-[10px] text-white">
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
        title="Change Account Password"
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
              <label className="ds-label">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="ds-input"
              />
            </div>
          ) : null}
          <div>
            <label className="ds-label">New Password (min. 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="ds-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(false)}
              className="ds-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={changePwMutation.isPending} className="ds-btn-primary">
              {changePwMutation.isPending ? "Saving..." : "Save Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BackButton({ to, label = "Back" }: { to: string; label?: string }) {
  const { navigate } = useRouter();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className="no-print ds-btn-secondary min-h-[34px] px-3 text-[12.5px]"
    >
      <ChevronLeft className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

export function Breadcrumb({ items }: { items: Array<{ label: string; to?: string }> }) {
  const { navigate } = useRouter();
  return (
    <nav className="no-print flex flex-wrap items-center gap-1.5 text-[13px] text-[#737373]">
      {items.map((item, idx) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-[#A3A3A3]" /> : null}
          {item.to ? (
            <button
              type="button"
              onClick={() => navigate(item.to!)}
              className="font-medium text-[#737373] transition-colors hover:text-[#0A0A0A] hover:underline"
            >
              {item.label}
            </button>
          ) : (
            <span className="font-semibold text-[#0A0A0A]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
