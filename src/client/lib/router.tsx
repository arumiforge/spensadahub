import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

interface RouterContextValue {
  pathname: string;
  search: string;
  searchParams: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  setSearchParams: (
    updater: Record<string, string | null | undefined>,
    options?: { replace?: boolean },
  ) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [loc, setLoc] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));

  useEffect(() => {
    const onPop = () => {
      setLoc({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    if (options?.replace) {
      window.history.replaceState({}, "", url.pathname + url.search);
    } else {
      window.history.pushState({}, "", url.pathname + url.search);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
    setLoc({ pathname: url.pathname, search: url.search });
  }, []);

  const setSearchParams = useCallback(
    (updater: Record<string, string | null | undefined>, options?: { replace?: boolean }) => {
      const next = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(updater)) {
        if (v === null || v === undefined || v === "") {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      }
      const queryStr = next.toString();
      const target = `${window.location.pathname}${queryStr ? `?${queryStr}` : ""}`;
      if (options?.replace ?? true) {
        window.history.replaceState({}, "", target);
      } else {
        window.history.pushState({}, "", target);
      }
      setLoc({ pathname: window.location.pathname, search: queryStr ? `?${queryStr}` : "" });
    },
    [],
  );

  return (
    <RouterContext.Provider
      value={{
        pathname: loc.pathname,
        search: loc.search,
        searchParams: new URLSearchParams(loc.search),
        navigate,
        setSearchParams,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("useRouter must be used inside RouterProvider");
  return ctx;
}
