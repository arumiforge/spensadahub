import { QueryClientProvider } from "@tanstack/react-query";
import { AppShell } from "./components/layout/AppShell";
import { ToastProvider } from "./components/ui/ToastProvider";
import { queryClient } from "./lib/api";
import { AppSessionProvider, useAppSession } from "./lib/auth-context";
import { RouterProvider, useRouter } from "./lib/router";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminReportsPage } from "./pages/admin/AdminReportsPage";
import { AdminRequestsPage } from "./pages/admin/AdminRequestsPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";
import { AdminTaxonomiesPage } from "./pages/admin/AdminTaxonomiesPage";
import { AdminTemplatesPage } from "./pages/admin/AdminTemplatesPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { BrandKitPage } from "./pages/BrandKitPage";
import { CalendarPage } from "./pages/CalendarPage";
import { CatalogPage } from "./pages/CatalogPage";
import { EventDetailPage, EventsPage } from "./pages/EventsPage";
import { GuideAndRequestPage } from "./pages/GuideAndRequestPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { PackDetailPage, PacksPage } from "./pages/PacksPage";
import { SetupPage } from "./pages/SetupPage";
import { TasksWorkspacePage } from "./pages/TasksWorkspacePage";
import { TemplateDetailPage } from "./pages/TemplateDetailPage";

function ForbiddenPanel() {
  const { navigate } = useRouter();
  return (
    <div className="ds-panel mx-auto max-w-lg p-8 text-center">
      <p className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#737373] uppercase">
        HTTP 403 · RESTRICTED ACCESS
      </p>
      <h2 className="mt-2 text-[18px] font-semibold text-[#0A0A0A]">Insufficient Permissions</h2>
      <p className="mt-1.5 text-[13.5px] text-[#525252]">
        This page is only available for Publication Coordinators or Super Admins of SMP Negeri 1
        Dawe.
      </p>
      <button type="button" onClick={() => navigate("/")} className="ds-btn-primary mt-5">
        Back to Overview
      </button>
    </div>
  );
}

function AuthenticatedRoutes() {
  const { pathname, navigate } = useRouter();
  const { user } = useAppSession();

  const isManager = user?.role === "super_admin" || user?.role === "coordinator";
  const isSuperAdmin = user?.role === "super_admin";

  const renderPage = () => {
    if (pathname === "/" || pathname === "/login" || pathname === "/setup") {
      return <HomePage />;
    }
    if (pathname === "/templates") {
      return <CatalogPage />;
    }
    if (pathname.startsWith("/templates/")) {
      const slug = decodeURIComponent(pathname.slice("/templates/".length));
      return <TemplateDetailPage idOrSlug={slug} />;
    }
    if (pathname === "/favorites") {
      return <CatalogPage favoritesOnly />;
    }
    if (pathname === "/packs") {
      return <PacksPage />;
    }
    if (pathname.startsWith("/packs/")) {
      const slug = decodeURIComponent(pathname.slice("/packs/".length));
      return <PackDetailPage idOrSlug={slug} />;
    }
    if (pathname === "/events") {
      return <EventsPage />;
    }
    if (pathname.startsWith("/events/")) {
      const slug = decodeURIComponent(pathname.slice("/events/".length));
      return <EventDetailPage idOrSlug={slug} />;
    }
    if (pathname === "/calendar") {
      return <CalendarPage />;
    }
    if (pathname === "/my-tasks") {
      return <TasksWorkspacePage mode="mine" />;
    }
    if (pathname === "/brand-kit") {
      return <BrandKitPage />;
    }
    if (pathname === "/guide") {
      return <GuideAndRequestPage />;
    }

    // Management Routes
    if (pathname === "/admin") {
      return isManager ? <AdminDashboardPage /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/templates") {
      return isManager ? <AdminTemplatesPage /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/tasks") {
      return isManager ? <TasksWorkspacePage mode="admin" /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/requests") {
      return isManager ? <AdminRequestsPage /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/taxonomies") {
      return isManager ? <AdminTaxonomiesPage /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/reports") {
      return isManager ? <AdminReportsPage /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/users") {
      return isSuperAdmin ? <AdminUsersPage /> : <ForbiddenPanel />;
    }
    if (pathname === "/admin/settings") {
      return isSuperAdmin ? <AdminSettingsPage /> : <ForbiddenPanel />;
    }

    return (
      <div className="ds-panel mx-auto max-w-lg p-8 text-center">
        <p className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#737373] uppercase">
          HTTP 404 · NOT FOUND
        </p>
        <h2 className="mt-2 text-[18px] font-semibold text-[#0A0A0A]">Page Not Found</h2>
        <p className="mt-1.5 text-[13.5px] text-[#525252]">
          The link you requested is not available.
        </p>
        <button type="button" onClick={() => navigate("/")} className="ds-btn-primary mt-5">
          Go to Overview
        </button>
      </div>
    );
  };

  return <AppShell>{renderPage()}</AppShell>;
}

function AppGate() {
  const { authStatus, isLoadingAuth, user } = useAppSession();

  if (isLoadingAuth || !authStatus) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] p-6">
        <img
          src="/icons/logo-spensada.svg"
          alt="SPENSADA HUB"
          className="h-12 w-12 animate-pulse rounded-lg border border-[#E0E0E0]"
        />
        <p className="mt-4 font-mono text-[12px] font-semibold tracking-[0.04em] text-[#0A0A0A] uppercase">
          Loading SPENSADA HUB...
        </p>
      </div>
    );
  }

  if (!authStatus.initialized) {
    return <SetupPage />;
  }

  if (!user) {
    return <LoginPage />;
  }

  return <AuthenticatedRoutes />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider>
        <ToastProvider>
          <AppSessionProvider>
            <AppGate />
          </AppSessionProvider>
        </ToastProvider>
      </RouterProvider>
    </QueryClientProvider>
  );
}
