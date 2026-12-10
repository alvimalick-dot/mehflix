import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import {
  guestPlanDraftSchema,
  type GuestPlanDraft,
  type GuestPlanItem,
} from "@mehflix/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const DRAFT_KEY = "mehflix_guest_plan";

export type PlanItem = GuestPlanItem;
type DraftPatch = Partial<Omit<GuestPlanDraft, "id">>;

type PlanContextValue = {
  draft: GuestPlanDraft | null;
  loading: boolean;
  error: string;
  addItem: (item: PlanItem) => Promise<boolean>;
  removeItem: (vendorId: string, sessionKey?: string) => Promise<void>;
  updateDraft: (patch: DraftPatch) => Promise<boolean>;
  clear: () => Promise<void>;
};

const PlanContext = createContext<PlanContextValue | null>(null);

function emptyDraft(): GuestPlanDraft {
  return { id: Crypto.randomUUID(), sessions: [], items: [] };
}

export function PlanProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<GuestPlanDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const draftRef = useRef<GuestPlanDraft | null>(null);
  const initialized = useRef(false);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void (async () => {
      try {
        const saved = await AsyncStorage.getItem(DRAFT_KEY);
        if (saved) {
          const parsed = guestPlanDraftSchema.safeParse(JSON.parse(saved));
          if (!parsed.success) {
            setError("Your saved plan couldn't be opened. Please contact Mehflix support.");
            return;
          }
          draftRef.current = parsed.data;
          setDraft(parsed.data);
          return;
        }
        const fresh = emptyDraft();
        await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(fresh));
        draftRef.current = fresh;
        setDraft(fresh);
      } catch {
        setError("We couldn't load your saved plan. Please try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = useCallback(async (next: GuestPlanDraft): Promise<boolean> => {
    const parsed = guestPlanDraftSchema.safeParse(next);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Your plan could not be saved.");
      return false;
    }
    draftRef.current = parsed.data;
    setDraft(parsed.data);
    try {
      const serialized = JSON.stringify(parsed.data);
      writeQueue.current = writeQueue.current.catch(() => undefined).then(() => AsyncStorage.setItem(DRAFT_KEY, serialized));
      await writeQueue.current;
      setError("");
      return true;
    } catch {
      setError("We couldn't save your plan. Check your device storage and try again.");
      return false;
    }
  }, []);

  const updateDraft = useCallback(async (patch: DraftPatch) => {
    const current = draftRef.current ?? emptyDraft();
    return persist({ ...current, ...patch });
  }, [persist]);

  const addItem = useCallback(async (item: PlanItem) => {
    const current = draftRef.current ?? emptyDraft();
    const exists = current.items.some(
      (entry) => entry.vendorId === item.vendorId && entry.sessionKey === item.sessionKey,
    );
    if (exists) return false;
    if (current.items.length >= 30) {
      setError("Your plan can include up to 30 vendors. Remove one before adding another.");
      return false;
    }
    return persist({ ...current, items: [...current.items, item] });
  }, [persist]);

  const removeItem = useCallback(async (vendorId: string, sessionKey?: string) => {
    const current = draftRef.current;
    if (!current) return;
    await persist({
      ...current,
      items: current.items.filter((item) =>
        item.vendorId !== vendorId || (sessionKey !== undefined && item.sessionKey !== sessionKey),
      ),
    });
  }, [persist]);

  const clear = useCallback(async () => {
    try {
      await writeQueue.current.catch(() => undefined);
      await AsyncStorage.removeItem(DRAFT_KEY);
      draftRef.current = null;
      setDraft(null);
      setError("");
    } catch {
      setError("Your plan was sent, but we couldn't clear the saved draft from this device.");
    }
  }, []);

  const value = useMemo<PlanContextValue>(() => ({
    draft,
    loading,
    error,
    addItem,
    removeItem,
    updateDraft,
    clear,
  }), [addItem, clear, draft, error, loading, removeItem, updateDraft]);

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan() {
  const value = useContext(PlanContext);
  if (!value) throw new Error("usePlan must be used inside PlanProvider");
  return value;
}
