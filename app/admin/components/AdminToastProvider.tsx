"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastKind = "success" | "error";

type ToastState = {
  message: string;
  kind: ToastKind;
} | null;

type ShowToast = (kind: ToastKind, message: string) => void;

const AdminToastContext = createContext<ShowToast | null>(null);

export const useAdminToast = (): ShowToast => {
  const showToast = useContext(AdminToastContext);
  if (!showToast) {
    throw new Error("useAdminToast must be used within AdminToastProvider");
  }
  return showToast;
};

export const AdminToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<ToastState>(null);
  const timerRef = useRef(0);

  const showToast = useCallback<ShowToast>((kind, message) => {
    window.clearTimeout(timerRef.current);
    setToast({ kind, message });
    timerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const value = useMemo(() => showToast, [showToast]);

  return (
    <AdminToastContext.Provider value={value}>
      {children}
      {toast && (
        <p className={`admin-toast admin-toast--${toast.kind}`} role="status" aria-live="polite">
          {toast.message}
        </p>
      )}
    </AdminToastContext.Provider>
  );
};