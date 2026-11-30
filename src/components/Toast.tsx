import { AlertTriangle, Camera, CheckCircle2, Tag } from 'lucide-react';

export type ToastTone = 'success' | 'warning' | 'info';

export interface ToastMessage {
  text: string;
  tone: ToastTone;
  icon?: 'check' | 'warn' | 'camera' | 'tag';
  visible: boolean;
}

interface ToastProps {
  toast: ToastMessage;
}

export function Toast({ toast }: ToastProps) {
  const Icon =
    toast.icon === 'warn'
      ? AlertTriangle
      : toast.icon === 'camera'
        ? Camera
        : toast.icon === 'tag'
          ? Tag
          : CheckCircle2;

  const iconColor =
    toast.tone === 'warning'
      ? 'text-amber-400'
      : toast.tone === 'info'
        ? 'text-sky-400'
        : 'text-emerald-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 pointer-events-none ${
        toast.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
      }`}
    >
      <div className="bg-slate-800 border border-sky-500/50 text-white px-5 py-3 rounded-2xl shadow-2xl text-xs sm:text-sm font-medium flex items-center gap-2.5">
        <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
