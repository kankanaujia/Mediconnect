"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { dismissToast, getServerState, getState, subscribe } from "@/lib/toast";

const STYLE = {
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-900", Icon: CheckCircle2, icon: "text-emerald-600" },
  error: { box: "border-red-200 bg-red-50 text-red-900", Icon: XCircle, icon: "text-red-600" },
  info: { box: "border-sky-200 bg-sky-50 text-sky-900", Icon: Info, icon: "text-sky-600" },
};

/** Renders toasts (bottom right) and the confirm dialog. Mounted once in the root layout. */
export default function Toaster() {
  const { toasts, confirm } = useSyncExternalStore(subscribe, getState, getServerState);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirm) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && confirm.resolve(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm]);

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:w-96"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const { box, Icon, icon } = STYLE[t.kind];
          return (
            <div
              key={t.id}
              role={t.kind === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${box} animate-[toast-in_.2s_ease-out]`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${icon}`} />
              <p className="flex-1 leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {confirm ? (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 px-4 backdrop-blur-[2px]"
          onClick={() => confirm.resolve(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-message"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p id="confirm-message" className="text-base text-gray-800">
              {confirm.message}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => confirm.resolve(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => confirm.resolve(true)}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                  confirm.danger ? "bg-red-600 hover:bg-red-700" : "bg-gray-900 hover:bg-black"
                }`}
              >
                {confirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
