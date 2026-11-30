import { Bone, Pause, RotateCw, SlidersHorizontal } from 'lucide-react';
import type { CameraPreset, InspectorStats } from '../types/avatar';
import { calculateBmiMetrics } from '../utils/math';

interface ViewportOverlayProps {
  heightCm: number;
  weightKg: number;
  stats: InspectorStats;
  showSkeleton: boolean;
  autoRotate: boolean;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleSkeleton: () => void;
  onToggleAutoRotate: () => void;
  onOpenMobilePanel: () => void;
}

const CAMERA_PRESETS: ReadonlyArray<{ id: CameraPreset; label: string }> = [
  { id: 'full', label: 'Full Body' },
  { id: 'face', label: 'Wajah' },
  { id: 'necklace', label: 'Kalung' },
  { id: 'shoes', label: 'Sepatu' },
  { id: 'side', label: 'Samping' },
  { id: 'back', label: 'Belakang' },
];

export function ViewportOverlay({
  heightCm,
  weightKg,
  stats,
  showSkeleton,
  autoRotate,
  onCameraPreset,
  onToggleSkeleton,
  onToggleAutoRotate,
  onOpenMobilePanel,
}: ViewportOverlayProps) {
  const bmi = calculateBmiMetrics(heightCm, weightKg);

  return (
    <>
      {/* Top-left proportion & GLB inspector card + Mobile drawer button */}
      <div className="absolute top-3 inset-x-3 sm:top-5 sm:left-5 sm:right-auto pointer-events-none flex items-start justify-between gap-2 z-20">
        <div className="pointer-events-auto bg-slate-900/95 border border-slate-700/80 rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 shadow-xl min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xs sm:text-base font-bold tracking-tight text-white">
              Avatar 3D Rigged
            </h1>
            <span className="hidden sm:inline-flex text-[10px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-md">
              Armature + Shape Keys
            </span>
          </div>
          <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center gap-x-2 sm:gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-300">
            <span>
              <strong className="text-white">{heightCm} cm</strong>
            </span>
            <span className="text-slate-600">•</span>
            <span>
              <strong className="text-white">{weightKg} kg</strong>
            </span>
            <span className="text-slate-600">•</span>
            <span>
              BMI <strong className="text-sky-300">{bmi.formattedBmi}</strong>
            </span>
          </div>
          <div className="hidden sm:flex mt-1.5 pt-1.5 border-t border-slate-800 flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
            <span>
              Mesh: <strong className="text-emerald-300">{stats.meshes}</strong>
            </span>
            <span>•</span>
            <span>
              Tulang: <strong className="text-sky-300">{stats.bones}</strong>
            </span>
            <span>•</span>
            <span>
              Shape Keys: <strong className="text-amber-300">{stats.morphs}</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenMobilePanel}
          className="lg:hidden pointer-events-auto shrink-0 bg-slate-800/95 hover:bg-slate-700 text-white border border-slate-600/80 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg flex items-center gap-1.5 transition cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          <span>Atur Model</span>
        </button>
      </div>

      {/* Desktop top-right gesture hint */}
      <div className="hidden lg:block absolute top-4 right-5 z-10 pointer-events-none text-[11px] text-slate-400 bg-slate-900/90 px-3 py-1.5 rounded-xl border border-slate-800">
        Klik kiri: putar • Klik kanan/Shift: geser fokus • Scroll: zoom bebas
      </div>

      {/* Bottom camera preset & quick action bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-wrap items-center justify-center gap-1.5 px-3 w-full max-w-2xl pointer-events-none">
        <div className="pointer-events-auto bg-slate-900/95 border border-slate-700/80 rounded-2xl p-1.5 flex flex-wrap items-center justify-center gap-1 shadow-2xl">
          {CAMERA_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onCameraPreset(preset.id)}
              className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-700/80 transition cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
          <div className="w-px h-5 bg-slate-700 mx-0.5 hidden sm:block" />
          <button
            type="button"
            onClick={onToggleSkeleton}
            aria-pressed={showSkeleton}
            title="Lihat Struktur 22 Tulang"
            className={`px-2.5 py-2 rounded-xl text-xs font-medium border transition flex items-center gap-1.5 cursor-pointer ${
              showSkeleton
                ? 'bg-sky-500/20 text-sky-300 border-sky-400'
                : 'text-slate-300 bg-slate-800/90 hover:bg-slate-700 border-slate-700'
            }`}
          >
            <Bone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rig</span>
          </button>
          <button
            type="button"
            onClick={onToggleAutoRotate}
            aria-pressed={autoRotate}
            title="Putar Otomatis"
            className={`px-2.5 py-2 rounded-xl text-xs font-medium text-sky-300 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 transition flex items-center gap-1.5 cursor-pointer ${
              autoRotate ? 'opacity-100' : 'opacity-65'
            }`}
          >
            {autoRotate ? (
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{autoRotate ? 'Putar' : 'Diam'}</span>
          </button>
        </div>
      </div>
    </>
  );
}
