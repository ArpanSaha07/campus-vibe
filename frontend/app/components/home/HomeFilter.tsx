"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { FilterKey } from "@/app/lib/event-filters";

interface HomeFilterValue {
  filter: FilterKey;
  setFilter: (key: FilterKey) => void;
}

const HomeFilterContext = createContext<HomeFilterValue | undefined>(undefined);

/**
 * The home page's chosen filter. It sits above the events so the phone's floor
 * tiles can be shown and tapped before the events arrive, or if they never do.
 */
export function HomeFilterProvider({ children }: { children: ReactNode }) {
  const [filter, setFilter] = useState<FilterKey>("featured");
  const value = useMemo(() => ({ filter, setFilter }), [filter]);
  return <HomeFilterContext.Provider value={value}>{children}</HomeFilterContext.Provider>;
}

export function useHomeFilter() {
  const context = useContext(HomeFilterContext);
  if (context === undefined) {
    throw new Error("useHomeFilter must be used within HomeFilterProvider");
  }
  return context;
}
