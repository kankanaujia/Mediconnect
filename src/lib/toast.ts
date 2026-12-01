"use client";

/**
 * Small app-wide notifications and a confirm dialog, replacing the browser's
 * alert() and confirm(). <Toaster /> in the root layout renders them.
 */

export type ToastKind = "success" | "error" | "info";
export type ToastItem = { id: number; kind: ToastKind; message: string };
export type ConfirmRequest = {
  message: string;
  confirmLabel: string;
  danger: boolean;
  resolve: (ok: boolean) => void;
};

type State = { toasts: ToastItem[]; confirm: ConfirmRequest | null };

let state: State = { toasts: [], confirm: null };
const listeners = new Set<() => void>();
let nextId = 1;

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getState = () => state;
const serverState: State = { toasts: [], confirm: null };
export const getServerState = () => serverState;

export function dismissToast(id: number) {
  set({ toasts: state.toasts.filter((t) => t.id !== id) });
}

function show(kind: ToastKind, message: string) {
  const id = nextId++;
  set({ toasts: [...state.toasts.slice(-3), { id, kind, message }] });
  // Errors stay a little longer so they can be read.
  setTimeout(() => dismissToast(id), kind === "error" ? 6000 : 4000);
}

export const toast = {
  success: (message: string) => show("success", message),
  error: (message: string) => show("error", message),
  info: (message: string) => show("info", message),
};

/** Asks the user to confirm. Resolves true when they press the confirm button. */
export function confirmDialog(
  message: string,
  options: { confirmLabel?: string; danger?: boolean } = {}
) {
  return new Promise<boolean>((resolve) => {
    state.confirm?.resolve(false);
    set({
      confirm: {
        message,
        confirmLabel: options.confirmLabel ?? "Yes, cancel it",
        danger: options.danger ?? true,
        resolve: (ok) => {
          set({ confirm: null });
          resolve(ok);
        },
      },
    });
  });
}
