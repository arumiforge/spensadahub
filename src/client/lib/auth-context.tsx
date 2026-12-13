import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import type { AuthUser, SchoolPublicBrand } from "../../shared/types/api";
import { apiRequest, queryClient } from "./api";

export interface AuthStatusPayload {
  initialized: boolean;
  user: AuthUser | null;
  googleEnabled: boolean;
  turnstileSiteKey: string | null;
  initialAdminEmailHint: string | null;
  brand: SchoolPublicBrand;
  categoryCount: number;
}

export interface AcademicYearDto {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface CategoryDto {
  id: string;
  parentId: string | null;
  codeNum: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ThemeDto {
  id: string;
  name: string;
  slug: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  bgSoftHex: string;
  usageHint: string;
  sortOrder: number;
  isActive: boolean;
}

export interface FormatDto {
  id: string;
  name: string;
  slug: string;
  mediaType: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultUnit: "cm" | "px" | "mm";
  defaultOrientation: "landscape" | "portrait" | "square";
  defaultRatio: string;
  icon: string;
  printGuideline: string;
  isQuickAction: boolean;
  sortOrder: number;
}

export interface TaxonomiesPayload {
  academicYears: AcademicYearDto[];
  categories: CategoryDto[];
  themes: ThemeDto[];
  formats: FormatDto[];
}

interface AppSessionContextValue {
  authStatus: AuthStatusPayload | undefined;
  isLoadingAuth: boolean;
  user: AuthUser | null;
  brand: SchoolPublicBrand | undefined;
  taxonomies: TaxonomiesPayload | undefined;
  selectedYearId: string;
  setSelectedYearId: (id: string) => void;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppSessionContext = createContext<AppSessionContextValue | null>(null);

export function AppSessionProvider({ children }: { children: ReactNode }) {
  const {
    data: authStatus,
    isLoading: isLoadingAuth,
    refetch,
  } = useQuery({
    queryKey: ["auth-status"],
    queryFn: () => apiRequest<AuthStatusPayload>("/api/auth/status"),
    staleTime: 30_000,
  });

  const user = authStatus?.user ?? null;

  const { data: taxonomies } = useQuery({
    queryKey: ["taxonomies"],
    queryFn: () => apiRequest<TaxonomiesPayload>("/api/taxonomies"),
    enabled: Boolean(user),
    staleTime: 120_000,
  });

  const [selectedYearId, setSelectedYearId] = useState("");

  useEffect(() => {
    if (!taxonomies?.academicYears.length) return;
    setSelectedYearId((prev) => {
      if (prev && taxonomies.academicYears.some((y) => y.id === prev)) return prev;
      const active =
        taxonomies.academicYears.find((y) => y.isActive) ?? taxonomies.academicYears[0];
      return active?.id ?? "";
    });
  }, [taxonomies]);

  const refreshAuth = async () => {
    await refetch();
    await queryClient.invalidateQueries({ queryKey: ["taxonomies"] });
  };

  const logout = async () => {
    await apiRequest("/api/auth/logout", { method: "POST" });
    queryClient.clear();
    await refetch();
  };

  return (
    <AppSessionContext.Provider
      value={{
        authStatus,
        isLoadingAuth,
        user,
        brand: authStatus?.brand,
        taxonomies,
        selectedYearId,
        setSelectedYearId,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AppSessionContext.Provider>
  );
}

export function useAppSession() {
  const ctx = useContext(AppSessionContext);
  if (!ctx) throw new Error("useAppSession must be used inside AppSessionProvider");
  return ctx;
}
