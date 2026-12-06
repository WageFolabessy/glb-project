import { useRef, type ChangeEvent } from 'react';
import { Camera, Check, Download, Play, Sparkles, Square, Sun, Tag, X } from 'lucide-react';
import { ANIMATION_CLIP_CATALOG } from '../three/animations';
import { getLightingPresetConfig, LIGHTING_PRESETS } from '../three/lightingPresets';
import {
  type AnimationClipId,
  type AvatarState,
  type ExpressionPreset,
  type JacketStyle,
  type LightingPreset,
  type MorphTargetName,
  type PantsStyle,
  type PoseName,
  type ShirtStyle,
  type ShoeStyle,
} from '../types/avatar';

interface ControlPanelProps {
  state: AvatarState;
  activeExpression: ExpressionPreset | null;
  isExporting: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onPoseChange: (pose: PoseName) => void;
  onToggleActiveClip: (clipId: AnimationClipId) => void;
  onToggleExportClip: (clipId: AnimationClipId) => void;
  onToggleLiveAnim: () => void;
  onExpressionPreset: (preset: ExpressionPreset) => void;
  onMorphChange: (key: MorphTargetName, value01: number) => void;
  onHeightChange: (heightCm: number) => void;
  onWeightChange: (weightKg: number) => void;
  onToggleRuler: () => void;
  onFaceUpload: (file: File) => void;
  onUseReferenceFace: () => void;
  onClearFacePhoto: () => void;
  onPhotoScaleChange: (scale: number) => void;
  onPhotoOffsetYChange: (offsetY: number) => void;
  onPhotoOpacityChange: (opacity: number) => void;
  onHairVolumeChange: (volume: number) => void;
  onSkinToneChange: (hex: string) => void;
  onJacketStyleChange: (style: JacketStyle) => void;
  onToggleJacketOpen: () => void;
  onShirtStyleChange: (style: ShirtStyle) => void;
  onPantsStyleChange: (style: PantsStyle) => void;
  onShoeStyleChange: (style: ShoeStyle) => void;
  onLightingPresetChange: (preset: LightingPreset) => void;
  onToggleNecklace: () => void;
  onDogTagUpload: (file: File) => void;
  onClearDogTagPhoto: () => void;
  onExportGLB: () => void;
}

const POSE_OPTIONS: ReadonlyArray<{ id: PoseName; label: string }> = [
  { id: 'apose', label: 'A-Pose (Bind Rig)' },
  { id: 'relaxed', label: 'Berdiri Santai' },
  { id: 'cafe', label: 'Tekuk Siku / 3/4' },
  { id: 'sit', label: 'Duduk / Lutut Tekuk' },
];

const EXPRESSION_OPTIONS: ReadonlyArray<{ id: ExpressionPreset; label: string }> = [
  { id: 'neutral', label: 'Netral' },
  { id: 'serious', label: 'Tegas' },
  { id: 'smile', label: 'Senyum' },
  { id: 'talk', label: 'Bicara' },
];

const MORPH_SLIDERS: ReadonlyArray<{ id: string; key: MorphTargetName; label: string }> = [
  { id: 'morph-serious', key: 'Serious', label: 'Tatapan Tegas (Serious)' },
  { id: 'morph-smile', key: 'Smile', label: 'Senyum Natural (Smile)' },
  { id: 'morph-mouth', key: 'MouthOpen', label: 'Buka Mulut (MouthOpen)' },
  { id: 'morph-blink', key: 'Blink', label: 'Kedip Mata (Blink)' },
  { id: 'morph-brow', key: 'BrowUp', label: 'Alis Terangkat (BrowUp)' },
];

const SKIN_SWATCHES: ReadonlyArray<{ hex: string; label: string; bgClass: string }> = [
  { hex: '#D8AD8A', label: 'Kuning Langsat', bgClass: 'bg-[#D8AD8A]' },
  { hex: '#C6926C', label: 'Sawo Matang Cerah', bgClass: 'bg-[#C6926C]' },
  { hex: '#B07A57', label: 'Sawo Matang', bgClass: 'bg-[#B07A57]' },
  { hex: '#946243', label: 'Cokelat Hangat', bgClass: 'bg-[#946243]' },
];

const JACKET_OPTIONS: ReadonlyArray<{ id: JacketStyle; label: string }> = [
  { id: 'charcoal_trucker', label: 'Charcoal' },
  { id: 'indigo_trucker', label: 'Indigo Biru' },
  { id: 'none', label: 'Tanpa Jaket' },
];

const SHIRT_OPTIONS: ReadonlyArray<{ id: ShirtStyle; label: string }> = [
  { id: 'black_beatles', label: 'Hitam "The Beatles"' },
  { id: 'white_graphic', label: 'Putih Grafis' },
  { id: 'grey_vneck', label: 'Abu "Persistent"' },
  { id: 'plain_dark', label: 'Polos Gelap' },
];

const PANTS_OPTIONS: ReadonlyArray<{ id: PantsStyle; label: string }> = [
  { id: 'black_faded', label: 'Black Faded' },
  { id: 'slate_blue', label: 'Slate Blue' },
  { id: 'ice_blue', label: 'Ice Blue' },
];

const SHOE_OPTIONS: ReadonlyArray<{ id: ShoeStyle; label: string }> = [
  { id: 'brown_chuck', label: 'Cokelat Tua' },
  { id: 'black_chuck', label: 'Hitam Klasik' },
];

function optionBtnClass(active: boolean, accent: 'sky' | 'amber' = 'sky'): string {
  if (active) {
    return accent === 'amber'
      ? 'bg-amber-500/20 border-amber-400 text-white'
      : 'bg-sky-500/20 border-sky-400 text-white';
  }
  return 'bg-slate-700/60 border-slate-600 text-slate-300 hover:bg-slate-700';
}

export function ControlPanel({
  state,
  activeExpression,
  isExporting,
  mobileOpen,
  onCloseMobile,
  onPoseChange,
  onToggleActiveClip,
  onToggleExportClip,
  onToggleLiveAnim,
  onExpressionPreset,
  onMorphChange,
  onHeightChange,
  onWeightChange,
  onToggleRuler,
  onFaceUpload,
  onUseReferenceFace,
  onClearFacePhoto,
  onPhotoScaleChange,
  onPhotoOffsetYChange,
  onPhotoOpacityChange,
  onHairVolumeChange,
  onSkinToneChange,
  onJacketStyleChange,
  onToggleJacketOpen,
  onShirtStyleChange,
  onPantsStyleChange,
  onShoeStyleChange,
  onLightingPresetChange,
  onToggleNecklace,
  onDogTagUpload,
  onClearDogTagPhoto,
  onExportGLB,
}: ControlPanelProps) {
  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const dogTagInputRef = useRef<HTMLInputElement | null>(null);
  const activeLighting = getLightingPresetConfig(state.lightingPreset);

  const heightM = (state.heightCm / 100).toFixed(2);
  const coveredByClosedJacket =
    state.showNecklace && state.jacketStyle !== 'none' && !state.jacketOpen;

  const necklaceStatusLabel = !state.showNecklace
    ? 'Nonaktif'
    : coveredByClosedJacket
      ? 'Dalam Jaket'
      : 'Aktif';

  const handleFaceFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFaceUpload(file);
  };

  const handleDogTagFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onDogTagUpload(file);
  };

  const handleClearFace = () => {
    if (faceInputRef.current) faceInputRef.current.value = '';
    onClearFacePhoto();
  };

  const handleClearDogTag = () => {
    if (dogTagInputRef.current) dogTagInputRef.current.value = '';
    onClearDogTagPhoto();
  };

  return (
    <aside
      aria-label="Panel Kontrol Avatar 3D"
      className={`fixed lg:static inset-y-0 right-0 z-30 w-full max-w-sm lg:w-96 bg-slate-900 border-l border-slate-800 flex flex-col transition-transform duration-300 shadow-2xl ${
        mobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
      }`}
    >
      {/* Header Panel */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-white">Studio Rig, Ekspresi &amp; .GLB</h2>
          <p className="text-xs text-slate-400">Anatomi organik • 22 Tulang • 5 Shape Keys</p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup panel kontrol"
          className="lg:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Control Sections */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Pencahayaan Studio */}
        <section
          aria-label="Preset Pencahayaan Studio"
          className="bg-slate-800/50 border border-amber-400/25 rounded-2xl p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pencahayaan Studio</span>
            </h3>
            <span className="text-[10px] text-slate-400 truncate">{activeLighting.label}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {LIGHTING_PRESETS.map((preset) => {
              const isSelected = state.lightingPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onLightingPresetChange(preset.id)}
                  className={`py-1.5 px-2.5 rounded-xl text-[11px] font-medium border transition flex items-center gap-2 cursor-pointer ${optionBtnClass(
                    isSelected,
                    'amber'
                  )}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                    style={{ backgroundColor: preset.swatchHex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-400 leading-snug">{activeLighting.shortDesc}</p>
        </section>

        {/* 1. Rig Tulang, Pose & Klip Animasi .glb */}
        <section className="bg-slate-800/50 border border-sky-500/30 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              1. Rig Tulang &amp; Klip Animasi
            </h3>
            <span className="text-[10px] bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded-md">
              22 Bones
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {POSE_OPTIONS.map((pose) => {
              const isSelected = state.activeClip === null && state.pose === pose.id;
              return (
                <button
                  key={pose.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onPoseChange(pose.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition cursor-pointer ${optionBtnClass(
                    isSelected,
                    'sky'
                  )}`}
                >
                  {pose.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-slate-300">Napas &amp; Kedip Otomatis</span>
            <button
              type="button"
              aria-pressed={state.liveAnim}
              onClick={onToggleLiveAnim}
              className={`px-3 py-1 rounded-lg text-[11px] font-medium bg-sky-500/20 text-sky-300 border border-sky-500/40 transition cursor-pointer ${
                state.liveAnim ? 'opacity-100' : 'opacity-60'
              }`}
            >
              {state.liveAnim ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          <div className="pt-2.5 border-t border-slate-700/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-300">
                Klip Animasi di File .glb
              </span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md">
                {state.exportClips.length} Klip Aktif
              </span>
            </div>
            <div className="space-y-1.5">
              {ANIMATION_CLIP_CATALOG.map((clip) => {
                const isPlaying = state.activeClip === clip.id;
                const isIncluded = state.exportClips.includes(clip.id);
                return (
                  <div
                    key={clip.id}
                    className={`flex items-center gap-1.5 p-1 rounded-xl border transition ${
                      isPlaying
                        ? 'bg-emerald-500/15 border-emerald-400/60'
                        : 'bg-slate-900/50 border-slate-700/60'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isPlaying}
                      onClick={() => onToggleActiveClip(clip.id)}
                      title={clip.description}
                      className="flex-1 flex items-center gap-2 px-2 py-1 text-left rounded-lg hover:bg-slate-700/50 transition cursor-pointer"
                    >
                      {isPlaying ? (
                        <Square
                          className="w-3 h-3 text-emerald-300 fill-emerald-300 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Play className="w-3 h-3 text-sky-300 shrink-0" aria-hidden="true" />
                      )}
                      <span className="text-[11px] font-medium text-slate-100 truncate">
                        {clip.label}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-auto">
                        {clip.duration.toFixed(1)}s
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Sertakan klip ${clip.label} di file .glb`}
                      aria-pressed={isIncluded}
                      onClick={() => onToggleExportClip(clip.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-medium border flex items-center gap-1 transition cursor-pointer ${
                        isIncluded
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Check
                        className={`w-3 h-3 ${isIncluded ? 'opacity-100' : 'opacity-30'}`}
                        aria-hidden="true"
                      />
                      <span>.glb</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. Ekspresi (Shape Keys) */}
        <section className="bg-slate-800/50 border border-amber-500/30 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              2. Ekspresi (Shape Keys)
            </h3>
            <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-md">
              5 Morphs
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {EXPRESSION_OPTIONS.map((expr) => (
              <button
                key={expr.id}
                type="button"
                aria-pressed={activeExpression === expr.id}
                onClick={() => onExpressionPreset(expr.id)}
                className={`py-1.5 px-1 rounded-xl text-[11px] font-medium border transition cursor-pointer ${optionBtnClass(
                  activeExpression === expr.id,
                  'amber'
                )}`}
              >
                {expr.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-1">
            {MORPH_SLIDERS.map((m) => {
              const pct = Math.round(state.morphs[m.key] * 100);
              return (
                <div key={m.key}>
                  <div className="flex justify-between text-[11px] mb-0.5">
                    <label htmlFor={m.id} className="text-slate-300">
                      {m.label}
                    </label>
                    <span className="text-amber-300">{pct}%</span>
                  </div>
                  <input
                    id={m.id}
                    type="range"
                    min={0}
                    max={100}
                    value={pct}
                    onChange={(e) => onMorphChange(m.key, Number(e.target.value) / 100)}
                    className="w-full"
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Proporsi Tubuh (1:1 Meter) */}
        <section className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-3.5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
            3. Proporsi Tubuh (1:1 Meter)
          </h3>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="slider-height" className="text-slate-300">
                Tinggi Badan
              </label>
              <span className="font-semibold text-white">
                {state.heightCm} cm ({heightM} m)
              </span>
            </div>
            <input
              id="slider-height"
              type="range"
              min={150}
              max={195}
              value={state.heightCm}
              onChange={(e) => onHeightChange(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="slider-weight" className="text-slate-300">
                Berat Badan / Postur
              </label>
              <span className="font-semibold text-white">{state.weightKg} kg</span>
            </div>
            <input
              id="slider-weight"
              type="range"
              min={40}
              max={95}
              value={state.weightKg}
              onChange={(e) => onWeightChange(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-xs text-slate-300">Penggaris Tinggi 3D</span>
            <button
              type="button"
              aria-pressed={state.showRuler}
              onClick={onToggleRuler}
              className={`px-3 py-1 rounded-lg text-xs font-medium bg-sky-500/20 text-sky-300 border border-sky-500/40 transition cursor-pointer ${
                state.showRuler ? 'opacity-100' : 'opacity-60'
              }`}
            >
              {state.showRuler ? 'Aktif' : 'Sembunyi'}
            </button>
          </div>
        </section>

        {/* 4. Wajah, Kulit & Rambut */}
        <section className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-3.5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            4. Wajah, Kulit &amp; Rambut
          </h3>
          <div className="space-y-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onUseReferenceFace}
                className="flex-1 cursor-pointer bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-100 text-xs font-medium py-2 px-3 rounded-xl text-center transition flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                <span>Foto Wajah Saya</span>
              </button>
              <label
                htmlFor="face-upload"
                className="flex-1 cursor-pointer bg-slate-700/80 hover:bg-slate-600/80 border border-slate-600 text-white text-xs font-medium py-2 px-3 rounded-xl text-center transition flex items-center justify-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>Unggah Lain</span>
              </label>
              <input
                ref={faceInputRef}
                id="face-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFaceFileChange}
                className="hidden"
              />
              {state.faceImage && (
                <button
                  type="button"
                  onClick={handleClearFace}
                  className="px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-medium transition cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>

          {state.faceImage && (
            <div className="space-y-2 pt-2 border-t border-slate-700/60">
              <div>
                <div className="flex justify-between text-[11px] mb-0.5">
                  <label htmlFor="photo-scale" className="text-slate-300">
                    Skala Wajah
                  </label>
                  <span className="text-sky-300">{Math.round(state.photoScale * 100)}%</span>
                </div>
                <input
                  id="photo-scale"
                  type="range"
                  min={60}
                  max={170}
                  value={Math.round(state.photoScale * 100)}
                  onChange={(e) => onPhotoScaleChange(Number(e.target.value) / 100)}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] mb-0.5">
                  <label htmlFor="photo-offset-y" className="text-slate-300">
                    Posisi Vertikal
                  </label>
                  <span className="text-sky-300">{state.photoOffsetY}</span>
                </div>
                <input
                  id="photo-offset-y"
                  type="range"
                  min={-60}
                  max={60}
                  value={state.photoOffsetY}
                  onChange={(e) => onPhotoOffsetYChange(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] mb-0.5">
                  <label htmlFor="photo-opacity" className="text-slate-300">
                    Blend Kulit
                  </label>
                  <span className="text-sky-300">{Math.round(state.photoOpacity * 100)}%</span>
                </div>
                <input
                  id="photo-opacity"
                  type="range"
                  min={20}
                  max={100}
                  value={Math.round(state.photoOpacity * 100)}
                  onChange={(e) => onPhotoOpacityChange(Number(e.target.value) / 100)}
                  className="w-full"
                />
              </div>
            </div>
          )}

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="slider-hair-vol" className="text-slate-300">
                Volume Rambut Gondrong
              </label>
              <span className="font-semibold text-white">
                Natural ({Math.round(state.hairVolume * 100)}%)
              </span>
            </div>
            <input
              id="slider-hair-vol"
              type="range"
              min={75}
              max={135}
              value={Math.round(state.hairVolume * 100)}
              onChange={(e) => onHairVolumeChange(Number(e.target.value) / 100)}
              className="w-full"
            />
          </div>

          <div>
            <span className="text-xs text-slate-300 block mb-1.5">
              Tone Kulit (Terpadu Wajah &amp; Tubuh)
            </span>
            <div className="grid grid-cols-4 gap-2">
              {SKIN_SWATCHES.map((swatch) => {
                const active = state.skinColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={swatch.label}
                    aria-pressed={active}
                    title={swatch.label}
                    onClick={() => onSkinToneChange(swatch.hex)}
                    className={`h-7 rounded-xl border-2 transition cursor-pointer ${swatch.bgClass} ${
                      active
                        ? 'border-sky-400 ring-2 ring-sky-400/30'
                        : 'border-transparent hover:border-slate-400/60'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Outfit & Aksesoris Anda */}
        <section className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-3.5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
            5. Outfit &amp; Aksesoris Anda
          </h3>

          <div>
            <span className="text-xs text-slate-300 block mb-1.5">
              Jaket Trucker (Wingman Denim)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {JACKET_OPTIONS.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  aria-pressed={state.jacketStyle === j.id}
                  onClick={() => onJacketStyleChange(j.id)}
                  className={`py-2 px-1.5 rounded-xl text-[11px] font-medium border transition cursor-pointer ${optionBtnClass(
                    state.jacketStyle === j.id
                  )}`}
                >
                  {j.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-400">Bukaan Jaket</span>
              <button
                type="button"
                aria-pressed={state.jacketOpen}
                onClick={onToggleJacketOpen}
                className="px-3 py-1 rounded-lg text-[11px] font-medium bg-sky-500/20 text-sky-300 border border-sky-500/40 transition cursor-pointer"
              >
                {state.jacketOpen ? 'Terbuka (Kaos Terlihat)' : 'Tertutup (Kancing)'}
              </button>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-300 block mb-1.5">Kaos Dalam</span>
            <div className="grid grid-cols-2 gap-1.5">
              {SHIRT_OPTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={state.shirtStyle === s.id}
                  onClick={() => onShirtStyleChange(s.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition cursor-pointer ${optionBtnClass(
                    state.shirtStyle === s.id
                  )}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-300 block mb-1.5">
              Celana Selvedge (Wingman Denim)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {PANTS_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={state.pantsStyle === p.id}
                  onClick={() => onPantsStyleChange(p.id)}
                  className={`py-2 px-1.5 rounded-xl text-[11px] font-medium border transition cursor-pointer ${optionBtnClass(
                    state.pantsStyle === p.id
                  )}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-300 block mb-1.5">
              Sepatu Kanvas (Chuck 70)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {SHOE_OPTIONS.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  aria-pressed={state.shoeStyle === sh.id}
                  onClick={() => onShoeStyleChange(sh.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition cursor-pointer ${optionBtnClass(
                    state.shoeStyle === sh.id
                  )}`}
                >
                  {sh.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1 space-y-2 border-t border-slate-700/50">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-200 font-medium block">
                  Kalung Double Dog-Tag
                </span>
                <span className="text-[10px] text-slate-400">
                  Geeta Gloria Folabessy (Merged Mesh)
                </span>
              </div>
              <button
                type="button"
                aria-pressed={state.showNecklace}
                onClick={onToggleNecklace}
                className={`px-3 py-1 rounded-lg text-xs font-medium bg-sky-500/20 text-sky-300 border border-sky-500/40 transition cursor-pointer ${
                  !state.showNecklace || coveredByClosedJacket ? 'opacity-60' : 'opacity-100'
                }`}
              >
                {necklaceStatusLabel}
              </button>
            </div>
            <div className="flex gap-1.5">
              <label
                htmlFor="dogtag-upload"
                className="flex-1 cursor-pointer bg-slate-700/70 hover:bg-slate-600/80 border border-slate-600 text-slate-200 text-[11px] font-medium py-1.5 px-2 rounded-xl text-center transition flex items-center justify-center gap-1.5"
              >
                <Tag className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>Unggah Foto Ukiran Tag</span>
              </label>
              <input
                ref={dogTagInputRef}
                id="dogtag-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleDogTagFileChange}
                className="hidden"
              />
              {state.dogTagImage && (
                <button
                  type="button"
                  onClick={handleClearDogTag}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-[11px] transition cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Footer: Download .GLB */}
      <div className="p-4 border-t border-slate-800 bg-slate-900 space-y-2">
        <button
          type="button"
          disabled={isExporting}
          onClick={onExportGLB}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 disabled:opacity-60 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2.5 transition cursor-pointer"
        >
          <Download className="w-5 h-5" aria-hidden="true" />
          <span>{isExporting ? 'Mengekspor .glb...' : 'Download Rigged Avatar (.glb)'}</span>
        </button>
        <p className="text-[11px] text-center text-slate-400">
          glTF 2.0: 22 Tulang • 5 Shape Keys • {state.exportClips.length} Klip Animasi
        </p>
      </div>
    </aside>
  );
}
