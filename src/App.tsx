import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { Toast, type ToastMessage } from './components/Toast';
import { ViewportOverlay } from './components/ViewportOverlay';
import { AvatarStudioEngine } from './three/AvatarStudioEngine';
import { USER_REFERENCE_FACE_URL, USER_REFERENCE_PHOTO_CALIBRATION } from './three/pbrSpecs';
import {
  DEFAULT_AVATAR_STATE,
  EXPRESSION_PRESETS,
  type AnimationClipId,
  type AvatarState,
  type CameraPreset,
  type ExpressionPreset,
  type InspectorStats,
  type JacketStyle,
  type LightingPreset,
  type MorphTargetName,
  type PantsStyle,
  type PoseName,
  type ShirtStyle,
  type ShoeStyle,
} from './types/avatar';
import { clamp, validateImageFile } from './utils/math';

export default function App() {
  const [avatarState, setAvatarState] = useState<AvatarState>(DEFAULT_AVATAR_STATE);
  const [activeExpression, setActiveExpression] = useState<ExpressionPreset | null>('serious');
  const [stats, setStats] = useState<InspectorStats>({ meshes: 16, bones: 22, morphs: 5 });
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<ToastMessage>({
    text: '',
    tone: 'success',
    icon: 'check',
    visible: false,
  });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AvatarStudioEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'success',
      icon: ToastMessage['icon'] = 'check'
    ) => {
      setToast({ text, tone, icon, visible: true });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }));
      }, 3600);
    },
    []
  );

  // Mount imperative Three.js engine once without React StrictMode leaks
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const engine = new AvatarStudioEngine({
      container,
      initialState: DEFAULT_AVATAR_STATE,
      onStatsChange: setStats,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Push reactive UI state changes to the live Three.js engine
  useEffect(() => {
    engineRef.current?.syncState(avatarState);
  }, [avatarState]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadValidatedImage = useCallback(
    (file: File, onLoaded: (img: HTMLImageElement) => void) => {
      const validation = validateImageFile(file);
      if (!validation.valid) {
        showToast(validation.error ?? 'Format foto tidak valid.', 'warning', 'warn');
        return;
      }
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        onLoaded(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        showToast('Gagal memuat gambar yang dipilih.', 'warning', 'warn');
      };
      img.src = objUrl;
    },
    [showToast]
  );

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handlePoseChange = useCallback((pose: PoseName) => {
    setAvatarState((prev) => ({ ...prev, pose, activeClip: null }));
  }, []);

  const handleToggleActiveClip = useCallback((clipId: AnimationClipId) => {
    setAvatarState((prev) => ({
      ...prev,
      activeClip: prev.activeClip === clipId ? null : clipId,
    }));
  }, []);

  const handleToggleExportClip = useCallback((clipId: AnimationClipId) => {
    setAvatarState((prev) => {
      const exists = prev.exportClips.includes(clipId);
      const nextClips = exists
        ? prev.exportClips.filter((c) => c !== clipId)
        : [...prev.exportClips, clipId];
      return { ...prev, exportClips: nextClips };
    });
  }, []);

  const handleExpressionPreset = useCallback((preset: ExpressionPreset) => {
    setActiveExpression(preset);
    setAvatarState((prev) => ({
      ...prev,
      morphs: { ...EXPRESSION_PRESETS[preset] },
    }));
  }, []);

  const handleMorphChange = useCallback((key: MorphTargetName, value01: number) => {
    setActiveExpression(null);
    setAvatarState((prev) => ({
      ...prev,
      morphs: {
        ...prev.morphs,
        [key]: clamp(value01, 0, 1),
      },
    }));
  }, []);

  const handleFaceUpload = useCallback(
    (file: File) => {
      loadValidatedImage(file, (img) => {
        setAvatarState((prev) => ({ ...prev, faceImage: img }));
        showToast('Foto wajah berhasil diproyeksikan.', 'info', 'camera');
      });
    },
    [loadValidatedImage, showToast]
  );

  const handleUseReferenceFace = useCallback(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setAvatarState((prev) => ({
        ...prev,
        faceImage: img,
        skinColor: '#C6926C',
        photoScale: USER_REFERENCE_PHOTO_CALIBRATION.photoScale,
        photoOffsetY: USER_REFERENCE_PHOTO_CALIBRATION.photoOffsetY,
        photoOpacity: USER_REFERENCE_PHOTO_CALIBRATION.photoOpacity,
      }));
      engineRef.current?.setCameraPreset('face');
      showToast('Foto referensi wajah Anda diproyeksikan.', 'info', 'camera');
    };
    img.onerror = () => {
      showToast('Gagal memuat foto referensi wajah.', 'warning', 'warn');
    };
    img.src = USER_REFERENCE_FACE_URL;
  }, [showToast]);

  const handleDogTagUpload = useCallback(
    (file: File) => {
      loadValidatedImage(file, (img) => {
        setAvatarState((prev) => ({ ...prev, dogTagImage: img }));
        showToast('Foto ukiran Dog-Tag diperbarui.', 'info', 'tag');
      });
    },
    [loadValidatedImage, showToast]
  );

  const handleExportGLB = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setIsExporting(true);
    try {
      const glbBuffer = await engine.exportGLB();
      const blob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Avatar_${avatarState.heightCm}cm_${avatarState.weightKg}kg_Rigged.glb`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      const kb = Math.round(glbBuffer.byteLength / 1024);
      const clipLabel =
        avatarState.exportClips.length > 0
          ? ` • ${avatarState.exportClips.length} Klip Animasi`
          : '';
      showToast(
        `Rigged .glb siap (${kb} KB • 22 Tulang • 5 Shape Keys${clipLabel})!`,
        'success',
        'check'
      );
    } catch {
      showToast('Gagal mengekspor .glb. Coba ulangi.', 'warning', 'warn');
    } finally {
      setIsExporting(false);
    }
  }, [avatarState.exportClips.length, avatarState.heightCm, avatarState.weightKg, showToast]);

  return (
    <div className="bg-slate-950 text-slate-100 h-screen w-screen overflow-hidden flex flex-col lg:flex-row select-none">
      {/* Main 3D Viewport */}
      <main className="relative flex-1 h-full w-full overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900">
        <div
          ref={viewportRef}
          data-testid="viewport-container"
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />

        <ViewportOverlay
          heightCm={avatarState.heightCm}
          weightKg={avatarState.weightKg}
          stats={stats}
          showSkeleton={avatarState.showSkeleton}
          autoRotate={avatarState.autoRotate}
          onCameraPreset={handleCameraPreset}
          onToggleSkeleton={() =>
            setAvatarState((prev) => ({ ...prev, showSkeleton: !prev.showSkeleton }))
          }
          onToggleAutoRotate={() =>
            setAvatarState((prev) => ({ ...prev, autoRotate: !prev.autoRotate }))
          }
          onOpenMobilePanel={() => setMobilePanelOpen(true)}
        />

        <Toast toast={toast} />
      </main>

      {/* Rigging, Expression & Outfit Control Sidebar */}
      <ControlPanel
        state={avatarState}
        activeExpression={activeExpression}
        isExporting={isExporting}
        mobileOpen={mobilePanelOpen}
        onCloseMobile={() => setMobilePanelOpen(false)}
        onPoseChange={handlePoseChange}
        onToggleActiveClip={handleToggleActiveClip}
        onToggleExportClip={handleToggleExportClip}
        onToggleLiveAnim={() =>
          setAvatarState((prev) => ({ ...prev, liveAnim: !prev.liveAnim }))
        }
        onExpressionPreset={handleExpressionPreset}
        onMorphChange={handleMorphChange}
        onHeightChange={(heightCm) =>
          setAvatarState((prev) => ({ ...prev, heightCm: clamp(heightCm, 150, 195) }))
        }
        onWeightChange={(weightKg) =>
          setAvatarState((prev) => ({ ...prev, weightKg: clamp(weightKg, 40, 95) }))
        }
        onToggleRuler={() =>
          setAvatarState((prev) => ({ ...prev, showRuler: !prev.showRuler }))
        }
        onFaceUpload={handleFaceUpload}
        onUseReferenceFace={handleUseReferenceFace}
        onClearFacePhoto={() => setAvatarState((prev) => ({ ...prev, faceImage: null }))}
        onPhotoScaleChange={(photoScale) =>
          setAvatarState((prev) => ({ ...prev, photoScale: clamp(photoScale, 0.6, 1.7) }))
        }
        onPhotoOffsetYChange={(photoOffsetY) =>
          setAvatarState((prev) => ({ ...prev, photoOffsetY: clamp(photoOffsetY, -60, 60) }))
        }
        onPhotoOpacityChange={(photoOpacity) =>
          setAvatarState((prev) => ({ ...prev, photoOpacity: clamp(photoOpacity, 0.2, 1.0) }))
        }
        onHairVolumeChange={(hairVolume) =>
          setAvatarState((prev) => ({ ...prev, hairVolume: clamp(hairVolume, 0.75, 1.35) }))
        }
        onSkinToneChange={(skinColor) => setAvatarState((prev) => ({ ...prev, skinColor }))}
        onJacketStyleChange={(jacketStyle: JacketStyle) =>
          setAvatarState((prev) => ({ ...prev, jacketStyle }))
        }
        onToggleJacketOpen={() =>
          setAvatarState((prev) => ({ ...prev, jacketOpen: !prev.jacketOpen }))
        }
        onShirtStyleChange={(shirtStyle: ShirtStyle) =>
          setAvatarState((prev) => ({ ...prev, shirtStyle }))
        }
        onPantsStyleChange={(pantsStyle: PantsStyle) =>
          setAvatarState((prev) => ({ ...prev, pantsStyle }))
        }
        onShoeStyleChange={(shoeStyle: ShoeStyle) =>
          setAvatarState((prev) => ({ ...prev, shoeStyle }))
        }
        onLightingPresetChange={(lightingPreset: LightingPreset) =>
          setAvatarState((prev) => ({ ...prev, lightingPreset }))
        }
        onToggleNecklace={() =>
          setAvatarState((prev) => ({ ...prev, showNecklace: !prev.showNecklace }))
        }
        onDogTagUpload={handleDogTagUpload}
        onClearDogTagPhoto={() => setAvatarState((prev) => ({ ...prev, dogTagImage: null }))}
        onExportGLB={handleExportGLB}
      />
    </div>
  );
}
