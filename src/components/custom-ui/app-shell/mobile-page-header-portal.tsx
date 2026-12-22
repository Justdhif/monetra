"use client";

import { createPortal } from "react-dom";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  ChartNoAxesCombined,
  FileBarChart2,
  PiggyBank,
  ReceiptText,
  UserRound,
} from "lucide-react";

const pageIcons = {
  transactions: ReceiptText,
  budgets: PiggyBank,
  insights: ChartNoAxesCombined,
  profile: UserRound,
  reports: FileBarChart2,
};

type PageIcon = keyof typeof pageIcons;
type SlotName = "action" | "title";
type HeaderSlots = Record<SlotName, HTMLDivElement | null>;
type HeaderContextValue = {
  setSlot: (slot: SlotName, element: HTMLDivElement | null) => void;
  slots: HeaderSlots;
};

const MobilePageHeaderContext = createContext<HeaderContextValue | null>(
  null,
);

function useMobilePageHeaderContext() {
  const context = useContext(MobilePageHeaderContext);
  if (!context) {
    throw new Error("Mobile page header components require their provider.");
  }
  return context;
}

export function MobilePageHeaderProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [slots, setSlots] = useState<HeaderSlots>({
    action: null,
    title: null,
  });
  const setSlot = useCallback((slot: SlotName, element: HTMLDivElement | null) => {
    setSlots((current) =>
      current[slot] === element ? current : { ...current, [slot]: element },
    );
  }, []);
  const context = useMemo(() => ({ setSlot, slots }), [setSlot, slots]);

  return (
    <MobilePageHeaderContext.Provider value={context}>
      {children}
    </MobilePageHeaderContext.Provider>
  );
}

export function MobilePageHeaderTitleSlot() {
  const { setSlot } = useMobilePageHeaderContext();
  const setTitleSlot = useCallback(
    (element: HTMLDivElement | null) => setSlot("title", element),
    [setSlot],
  );

  return (
    <div
      className="flex min-w-0 flex-1 items-center"
      ref={setTitleSlot}
    />
  );
}

export function MobilePageHeaderActionSlot() {
  const { setSlot } = useMobilePageHeaderContext();
  const setActionSlot = useCallback(
    (element: HTMLDivElement | null) => setSlot("action", element),
    [setSlot],
  );

  return (
    <div
      className="flex shrink-0 items-center"
      ref={setActionSlot}
    />
  );
}

export function MobilePageHeaderPortal({
  action,
  description,
  icon,
  title,
}: {
  action?: ReactNode;
  description: string;
  icon: PageIcon;
  title: string;
}) {
  const { slots } = useMobilePageHeaderContext();
  const Icon = pageIcons[icon];

  return (
    <>
      {slots.title
        ? createPortal(
            <div className="flex min-w-0 items-center gap-2">
              <Icon aria-hidden="true" className="size-8 shrink-0 text-primary" />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold leading-tight">
                  {title}
                </h1>
                <p className="truncate text-[11px] leading-tight text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>,
            slots.title,
          )
        : null}
      {slots.action && action
        ? createPortal(action, slots.action)
        : null}
    </>
  );
}
