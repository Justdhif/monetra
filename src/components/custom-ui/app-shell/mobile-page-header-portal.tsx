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
type HeaderSlots = { action: HTMLDivElement | null };
type HeaderContextValue = {
  setActionSlot: (element: HTMLDivElement | null) => void;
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
  });
  const setActionSlot = useCallback((element: HTMLDivElement | null) => {
    setSlots((current) =>
      current.action === element ? current : { action: element },
    );
  }, []);
  const context = useMemo(
    () => ({ setActionSlot, slots }),
    [setActionSlot, slots],
  );

  return (
    <MobilePageHeaderContext.Provider value={context}>
      {children}
    </MobilePageHeaderContext.Provider>
  );
}

export function MobilePageHeaderActionSlot() {
  const { setActionSlot: setActionSlotInContext } = useMobilePageHeaderContext();
  const setActionRef = useCallback(
    (element: HTMLDivElement | null) => setActionSlotInContext(element),
    [setActionSlotInContext],
  );

  return (
    <div className="flex shrink-0 items-center" ref={setActionRef} />
  );
}

export function MobilePageHeaderPortal({
  action,
}: {
  action?: ReactNode;
}) {
  const { slots } = useMobilePageHeaderContext();

  return (
    <>
      {slots.action && action
        ? createPortal(action, slots.action)
        : null}
    </>
  );
}
