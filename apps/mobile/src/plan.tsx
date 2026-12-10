import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type PlanItem = {
  vendorId: string;
  vendorName: string;
  packageId?: string;
  sessionKey?: string;
  notes?: string;
};

type PlanContextValue = {
  items: PlanItem[];
  addItem: (item: PlanItem) => void;
  removeItem: (vendorId: string) => void;
  clear: () => void;
};

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<PlanItem[]>([]);
  const value = useMemo<PlanContextValue>(() => ({
    items,
    addItem: (item) => setItems((current) => current.some((entry) => entry.vendorId === item.vendorId) ? current : [...current, item]),
    removeItem: (vendorId) => setItems((current) => current.filter((item) => item.vendorId !== vendorId)),
    clear: () => setItems([]),
  }), [items]);
  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan() {
  const value = useContext(PlanContext);
  if (!value) throw new Error("usePlan must be used inside PlanProvider");
  return value;
}

