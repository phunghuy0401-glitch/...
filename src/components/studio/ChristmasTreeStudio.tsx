import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Check,
  Download,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  ORNAMENT_CATEGORIES,
  type OrnamentId,
  TREE_THEMES,
  getOrnamentDef,
  getTreeTheme,
} from '../../studio/catalog';
import {
  type ExportedTreeImage,
  exportTreeToPng,
} from '../../studio/exportTreeImage';
import {
  clampToTreeZone,
  loadTreeStateFromStorage,
  saveTreeStateToStorage,
  treeDesignReducer,
} from '../../studio/treeState';
import {
  type StudioFilterTab,
  filterOrnamentCatalog,
  groupOrnamentsByCategory,
} from '../../studio/search';
import { CompanionSnowmanSvg, OrnamentSvg, StudioTreeSvg } from './OrnamentSvg';

interface SparkleBurst {
  id: number;
  xPct: number;
  yPct: number;
  color: string;
}

type StudioMode = 'edit' | 'showcase' | 'done';

interface ChristmasTreeStudioProps {
  open: boolean;
  onCloseToLetter: () => void;
  onPlayChime?: (freq?: number) => void;
}

export function ChristmasTreeStudio({
  open,
  onCloseToLetter,
  onPlayChime,
}: ChristmasTreeStudioProps) {
  const [state, dispatch] = useReducer(
    treeDesignReducer,
    undefined,
    loadTreeStateFromStorage,
  );
  const [activeTab, setActiveTab] = useState<StudioFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeToolId, setActiveToolId] = useState<OrnamentId | null>('bauble-pink');
  const [mode, setMode] = useState<StudioMode>('edit');
  const [exported, setExported] = useState<ExportedTreeImage | null>(null);
  const [exporting, setExporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [poppingUid, setPoppingUid] = useState<string | null>(null);
  const [bursts, setBursts] = useState<SparkleBurst[]>([]);
  const [dragState, setDragState] = useState<{
    uid: string;
    moved: boolean;
    startX: number;
    startY: number;
  } | null>(null);

  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const burstSeqRef = useRef(0);
  const popTimerRef = useRef<number | null>(null);
  const [duoSize, setDuoSize] = useState<{ w: number; h: number } | null>(null);

  const theme = useMemo(() => getTreeTheme(state.themeId), [state.themeId]);
  const filteredItems = useMemo(
    () => filterOrnamentCatalog({ tab: activeTab, query: searchQuery }),
    [activeTab, searchQuery],
  );
  const groupedItems = useMemo(
    () => groupOrnamentsByCategory(filteredItems),
    [filteredItems],
  );
  const activeToolDef = useMemo(
    () => (activeToolId ? getOrnamentDef(activeToolId) : undefined),
    [activeToolId],
  );

  // Persist user's tree automatically in localStorage so closing never loses work
  useEffect(() => {
    saveTreeStateToStorage(state);
  }, [state]);

  // Reset transient showcase/notice state whenever the Studio re-opens
  useEffect(() => {
    if (open) {
      setMode('edit');
      setStatusNotice(null);
      setDragState(null);
    }
  }, [open]);

  // Dynamically maximize the 1100×1040 tree+snowman stage inside whatever space is available
  // (fixes tiny tree on laptop / split-pane desktop / mobile viewports)
  useEffect(() => {
    if (!open || mode !== 'edit') return;
    const outer = stageOuterRef.current;
    if (!outer) return;

    const RATIO = 1100 / 1040;
    const measure = () => {
      const style = window.getComputedStyle(outer);
      const padX =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 8;
      const padY =
        parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + 8;
      const availW = Math.max(160, outer.clientWidth - padX);
      const availH = Math.max(160, outer.clientHeight - padY);
      const w = Math.min(availW, availH * RATIO);
      const h = w / RATIO;
      setDuoSize({ w: Math.floor(w), h: Math.floor(h) });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [open, mode]);

  // Keyboard accessibility: Escape closes back to letter; Delete removes selected ornament
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseToLetter();
      } else if (
        mode === 'edit' &&
        (e.key === 'Delete' || e.key === 'Backspace') &&
        state.selectedUid
      ) {
        e.preventDefault();
        dispatch({ type: 'REMOVE_ORNAMENT', uid: state.selectedUid });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, mode, state.selectedUid, onCloseToLetter]);

  const spawnStageSparkle = useCallback((xNorm: number, yNorm: number, color = '#ffe599') => {
    const id = ++burstSeqRef.current;
    setBursts((prev) => [
      ...prev.slice(-8),
      { id, xPct: xNorm * 100, yPct: yNorm * 100, color },
    ]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 680);
  }, []);

  const triggerPop = useCallback((uid: string) => {
    setPoppingUid(uid);
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
    }
    popTimerRef.current = window.setTimeout(() => {
      setPoppingUid(null);
    }, 360);
  }, []);

  const getNormalizedPoint = useCallback((clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  }, []);

  const handleTrayItemClick = useCallback(
    (ornId: OrnamentId) => {
      const def = getOrnamentDef(ornId);
      if (!def) return;

      if (def.actionKind === 'garland-color' || def.actionKind === 'garland-warm') {
        const target = def.actionKind === 'garland-color' ? 'multicolor' : 'warm';
        dispatch({ type: 'SET_GARLAND', garlandStyle: target });
        spawnStageSparkle(0.5, 0.45, target === 'multicolor' ? '#ff96c5' : '#ffe38a');
        onPlayChime?.(880);
        setStatusNotice(
          state.garlandStyle === target
            ? 'Đã tắt dây đèn trang trí.'
            : target === 'multicolor'
              ? 'Đã bật dây đèn màu lấp lánh!'
              : 'Đã bật dây đèn vàng ấm áp!',
        );
        return;
      }

      setActiveToolId(ornId);
      dispatch({ type: 'SELECT', uid: null });
      setStatusNotice(`Đã chọn "${def.name}" — Hãy ấn vào cây thông để đặt lên nhé!`);
    },
    [state.garlandStyle, spawnStageSparkle, onPlayChime],
  );

  const handleStageTap = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (mode !== 'edit') return;
      if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.treeBackdrop) {
        return;
      }
      if (!activeToolId) {
        dispatch({ type: 'SELECT', uid: null });
        return;
      }
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      if (!pt) return;

      const clamped = clampToTreeZone(pt.x, pt.y);
      const newUid = `orn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      dispatch({
        type: 'ADD_ORNAMENT',
        ornamentId: activeToolId,
        x: clamped.x,
        y: clamped.y,
        uid: newUid,
      });
      triggerPop(newUid);
      spawnStageSparkle(clamped.x, clamped.y, activeToolDef?.color ?? '#ffe49c');
      onPlayChime?.(980 + Math.random() * 240);
      setStatusNotice(null);
    },
    [mode, activeToolId, activeToolDef, getNormalizedPoint, triggerPop, spawnStageSparkle, onPlayChime],
  );

  const handleOrnamentPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, uid: string) => {
      if (mode !== 'edit') return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      dispatch({ type: 'SELECT', uid });
      setDragState({
        uid,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
      });
    },
    [mode],
  );

  const handleOrnamentPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, uid: string) => {
      if (!dragState || dragState.uid !== uid || mode !== 'edit') return;
      e.stopPropagation();
      const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
      if (dist > 4 || dragState.moved) {
        const pt = getNormalizedPoint(e.clientX, e.clientY);
        if (!pt) return;
        dispatch({
          type: 'MOVE_ORNAMENT',
          uid,
          x: pt.x,
          y: pt.y,
          recordHistory: !dragState.moved,
        });
        if (!dragState.moved) {
          setDragState((prev) => (prev ? { ...prev, moved: true } : null));
        }
      }
    },
    [dragState, mode, getNormalizedPoint],
  );

  const handleOrnamentPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, uid: string) => {
      if (dragState && dragState.uid === uid) {
        e.stopPropagation();
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setDragState(null);
      }
    },
    [dragState],
  );

  const handleSetTopper = useCallback(() => {
    if (!activeToolId || activeToolDef?.category !== 'stars') return;
    dispatch({ type: 'SET_TOPPER', topperId: activeToolId });
    spawnStageSparkle(0.5, 0.14, activeToolDef.color);
    onPlayChime?.(1174.66);
    setStatusNotice(`Đã đặt "${activeToolDef.name}" lên đỉnh cây!`);
  }, [activeToolId, activeToolDef, spawnStageSparkle, onPlayChime]);

  const handleFinishTree = useCallback(() => {
    setExporting(true);
    setStatusNotice(null);
    dispatch({ type: 'SELECT', uid: null });
    setMode('showcase');
    spawnStageSparkle(0.5, 0.18, '#ffe79e');
    spawnStageSparkle(0.32, 0.45, '#ff9ec8');
    spawnStageSparkle(0.68, 0.52, '#ffe79e');
    onPlayChime?.(1046.5);

    window.setTimeout(async () => {
      try {
        const result = await exportTreeToPng(state);
        setExported(result);
      } catch {
        setExported(null);
        setStatusNotice(
          'Chưa thể xuất ảnh PNG trên trình duyệt này. Cậu thử chụp màn hình giúp tớ nhé!',
        );
      } finally {
        setExporting(false);
      }
    }, 30);
  }, [state, spawnStageSparkle, onPlayChime]);

  const triggerDownload = useCallback(async () => {
    let img = exported;
    if (!img) {
      setExporting(true);
      try {
        img = await exportTreeToPng(state);
        setExported(img);
      } finally {
        setExporting(false);
      }
    }
    if (!img) return;
    const link = document.createElement('a');
    link.href = img.dataUrl;
    link.download = img.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusNotice('Đã lưu ảnh cây thông về máy! Cậu chỉ cần gửi ảnh này qua tin nhắn cho tớ nhé ♡');
    setMode('done');
  }, [exported, state]);

  if (!open) return null;

  const isShowcase = mode === 'showcase';
  const isDone = mode === 'done';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tree-studio-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 lg:p-6"
    >
      {/* Dimmed backdrop so the opened letter remains untouched beneath */}
      <div
        aria-hidden="true"
        onClick={onCloseToLetter}
        className="absolute inset-0 bg-[#120618]/78 backdrop-blur-md"
      />

      <div
        className="studio-modal-enter relative flex h-dvh w-screen flex-col overflow-hidden border-[#ffd8e8]/30 bg-[#23102b] text-[#fff6fa] shadow-[0_32px_96px_-12px_rgba(8,2,16,0.9)] md:h-[min(95dvh,880px)] md:w-[min(97vw,1280px)] md:rounded-[26px] md:border"
        style={{
          background: `linear-gradient(155deg, ${theme.bgTop} 0%, ${theme.bgMid} 56%, ${theme.bgBottom} 100%)`,
        }}
      >
        {/* Top compact bar — clean single-line title to maximize tree canvas space */}
        <header
          className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-3.5 py-2 md:px-6 md:py-3"
          style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
        >
          <div className="min-w-0">
            <h2
              id="tree-studio-title"
              className="font-editorial truncate text-[19px] font-semibold leading-tight tracking-[0.02em] text-[#fff8fc] md:text-[24px]"
            >
              {isShowcase || isDone
                ? 'My Little Christmas Tree'
                : 'My Little Christmas Tree Studio'}
            </h2>
            {mode === 'edit' && (
              <p className="hidden truncate text-[12px] text-[#f4d2e4]/75 md:block">
                Chạm vào cây để đặt đồ · Kéo để sắp xếp · Cây luôn có người tuyết bầu bạn
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onCloseToLetter}
            aria-label="Quay lại lá thư"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/18 bg-white/8 px-3 text-xs font-medium text-[#ffe8f2] transition-colors hover:bg-white/16 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe8c2] md:h-10 md:px-4 md:text-[13px]"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Quay lại thư</span>
          </button>
        </header>

        {/* Main Studio body — side-by-side starting at md (768px+) so laptop/preview panes stay HUGE */}
        {mode === 'edit' ? (
          <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
            {/* LEFT / UPPER: Dedicated non-overlapping guidance strip + Bare Interactive Tree Stage */}
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
              {/* Dedicated guidance bar in normal layout flow — NEVER overlaps tree & NEVER truncates */}
              <div
                role="status"
                aria-live="polite"
                className="flex shrink-0 flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-white/12 bg-[#2d1236]/92 px-3 py-1.5 text-center text-[12.5px] font-medium leading-snug text-[#fff7e8] sm:px-4 sm:py-2 md:text-[13.5px]"
              >
                {statusNotice &&
                (!activeToolDef ||
                  activeToolDef.actionKind === 'garland-color' ||
                  activeToolDef.actionKind === 'garland-warm' ||
                  statusNotice.includes('làm mới') ||
                  statusNotice.includes('đỉnh cây')) ? (
                  <span className="text-[#ffeab8]">{statusNotice}</span>
                ) : activeToolDef &&
                  activeToolDef.actionKind !== 'garland-color' &&
                  activeToolDef.actionKind !== 'garland-warm' ? (
                  <>
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center md:h-6 md:w-6">
                      <OrnamentSvg id={activeToolDef.id} />
                    </span>
                    <span className="[text-wrap:balance]">
                      Đã chọn <strong className="text-[#ffe9b5]">{activeToolDef.name}</strong> — Ấn vào cây thông để đặt lên nhé!
                    </span>
                    {activeToolDef.category === 'stars' && (
                      <button
                        type="button"
                        onClick={handleSetTopper}
                        className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full border border-[#ffe4a8]/75 bg-[#53245c] px-3 py-1 text-[11.5px] font-semibold text-[#fff4d4] hover:bg-[#662d70] md:text-[12px]"
                      >
                        Đặt lên đỉnh
                      </button>
                    )}
                  </>
                ) : (
                  <span className="text-[#f8dce9]">
                    Chọn một món đồ ở khay rồi ấn vào cây thông để tự tay trang trí nhé!
                  </span>
                )}
              </div>

              <div
                ref={stageOuterRef}
                className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-1.5 sm:p-2.5 md:p-3"
              >
                {/* Dreamy radial glow behind the tree */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, ${theme.haloColor} 0%, rgba(0,0,0,0) 68%)`,
                  }}
                />

                {/* Subtle starlight motes framing the tree */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {[
                    { l: '14%', t: '18%', s: 4 },
                    { l: '84%', t: '20%', s: 5 },
                    { l: '19%', t: '72%', s: 4 },
                    { l: '82%', t: '66%', s: 4 },
                    { l: '28%', t: '10%', s: 3 },
                    { l: '74%', t: '88%', s: 3.5 },
                  ].map((pt, i) => (
                    <span
                      key={i}
                      className="farewell-star-twinkle absolute rounded-full bg-[#ffecc4]"
                      style={{
                        left: pt.l,
                        top: pt.t,
                        width: pt.s,
                        height: pt.s,
                        animationDelay: `${i * 0.45}s`,
                        boxShadow: '0 0 8px rgba(255,228,180,0.8)',
                      }}
                    />
                  ))}
                </div>

                {/* Scenic 1100×1040 duo wrapper dynamically sized to fill maximum visible space */}
                <div
                  className="absolute left-1/2 top-1/2 aspect-[1100/1040] -translate-x-1/2 -translate-y-1/2 select-none"
                  style={
                    duoSize
                      ? { width: `${duoSize.w}px`, height: `${duoSize.h}px` }
                      : { width: '92%', maxHeight: '92%' }
                  }
                >
                  {/* Soft shared snow base connecting tree and companion snowman */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[4%] right-[2%] top-[87%] h-[11%] rounded-full"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, rgba(255,246,252,0.22) 0%, rgba(255,246,252,0) 72%)',
                    }}
                  />

                  {/* Purely decorative companion snowman beside the tree (non-interactive) */}
                  <div
                    aria-hidden="true"
                    data-testid="companion-snowman"
                    className="pointer-events-none absolute bottom-[5%] left-[77.6%] z-10 w-[21.6%] aspect-[220/320]"
                  >
                    <CompanionSnowmanSvg />
                  </div>

                  {/* Exact 920×1040 interactive coordinate stage shared with exportTreeImage.ts */}
                  <div
                    ref={stageRef}
                    onClick={handleStageTap}
                    data-testid="tree-studio-stage"
                    data-tree-backdrop="true"
                    className="relative z-20 h-full w-[83.636%] cursor-pointer touch-none select-none"
                  >
                    <div data-tree-backdrop="true" className="pointer-events-none absolute inset-0">
                      <StudioTreeSvg theme={theme} garlandStyle={state.garlandStyle} />
                    </div>

                  {/* Crown Star topper slot (empty until the user places a star!) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      if (activeToolDef?.category === 'stars') {
                        e.stopPropagation();
                        handleSetTopper();
                      }
                    }}
                    aria-label="Vị trí ngôi sao trên đỉnh cây"
                    className={`absolute left-1/2 top-[13.5%] z-10 h-[11%] w-[12.5%] -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-[#ffe8c2] ${
                      state.topperId
                        ? 'cursor-pointer hover:scale-110'
                        : activeToolDef?.category === 'stars'
                          ? 'cursor-pointer border-2 border-dashed border-[#ffe6a8]/75 bg-[#ffe6a8]/12 hover:scale-110'
                          : 'pointer-events-none'
                    }`}
                  >
                    {state.topperId && <OrnamentSvg id={state.topperId} />}
                  </button>

                {/* Placed interactive ornaments */}
                {state.ornaments.map((orn) => {
                  const isSelected = state.selectedUid === orn.uid;
                  const isPopping = poppingUid === orn.uid;
                  return (
                    <div
                      key={orn.uid}
                      role="button"
                      tabIndex={0}
                      aria-label={`Phụ kiện ${getOrnamentDef(orn.ornamentId)?.name ?? ''}`}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => handleOrnamentPointerDown(e, orn.uid)}
                      onPointerMove={(e) => handleOrnamentPointerMove(e, orn.uid)}
                      onPointerUp={(e) => handleOrnamentPointerUp(e, orn.uid)}
                      style={{
                        left: `${orn.x * 100}%`,
                        top: `${orn.y * 100}%`,
                        width: `${8.4 * orn.scale}%`,
                        aspectRatio: '1 / 1',
                        transform: `translate(-50%, -50%) rotate(${orn.rotation}deg)`,
                      }}
                      className={`absolute z-20 cursor-grab touch-none rounded-full active:cursor-grabbing after:absolute after:-inset-2 after:content-[''] md:after:inset-0 ${
                        isSelected
                          ? 'ring-2 ring-[#ffe8a8] ring-offset-2 ring-offset-transparent'
                          : ''
                      } ${isPopping ? 'ornament-pop' : ''}`}
                    >
                      <OrnamentSvg id={orn.ornamentId} />
                      {isSelected && (
                        <button
                          type="button"
                          aria-label="Xóa phụ kiện này"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: 'REMOVE_ORNAMENT', uid: orn.uid });
                          }}
                          className="absolute -right-3 -top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#e63354] text-white shadow-md hover:bg-[#ff4b6c]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Ephemeral placement sparkle bursts */}
                {bursts.map((b) => (
                  <div
                    key={b.id}
                    aria-hidden="true"
                    className="studio-sparkle-pop pointer-events-none absolute z-30 h-14 w-14 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${b.xPct}%`, top: `${b.yPct}%` }}
                  >
                    <svg viewBox="0 0 60 60" className="h-full w-full">
                      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                        <line
                          key={deg}
                          x1="30"
                          y1="30"
                          x2={30 + Math.cos((deg * Math.PI) / 180) * 24}
                          y2={30 + Math.sin((deg * Math.PI) / 180) * 24}
                          stroke={b.color}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      ))}
                      <circle cx="30" cy="30" r="5" fill="#ffffff" />
                    </svg>
                  </div>
                ))}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT / LOWER: Clean, effortless one-glance ornament finder & controls */}
            <aside className="flex max-h-[43dvh] shrink-0 flex-col border-t border-white/10 bg-[#1a0b22]/88 md:max-h-none md:w-[356px] md:border-l md:border-t-0 lg:w-[392px] xl:w-[424px]">
              {/* Compact top controls: 4 Tree Colors + 1-tap Lights quick toggles */}
              <div className="space-y-2 border-b border-white/10 px-3 pb-2.5 pt-2.5 md:px-4 md:pb-3 md:pt-3">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none md:grid md:grid-cols-2 md:gap-1.5">
                  {TREE_THEMES.map((t) => {
                    const active = t.id === state.themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => dispatch({ type: 'SET_THEME', themeId: t.id })}
                        className={`flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-left transition-all md:rounded-xl ${
                          active
                            ? 'border-[#ffd9eb]/85 bg-white/16 text-white shadow-[0_0_12px_rgba(255,190,224,0.18)]'
                            : 'border-white/12 bg-white/5 text-[#efd6e5]/86 hover:bg-white/10'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/45"
                          style={{
                            background: `linear-gradient(135deg, ${t.swatchPrimary} 50%, ${t.swatchAccent} 50%)`,
                          }}
                        />
                        <span className="whitespace-nowrap text-[11.5px] font-medium">
                          {t.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick search + always-visible 1-tap Garland Light toggles */}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#f0cce0]/55"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm nhanh: nơ, sao, kẹo..."
                      aria-label="Tìm nhanh đồ trang trí"
                      data-testid="studio-search-input"
                      className="h-9 w-full rounded-full border border-white/14 bg-white/6 pl-8 pr-7 text-[12.5px] text-[#fff6fb] placeholder-[#e2bfd4]/55 outline-none transition focus:border-[#ffc0de]/70 focus:bg-white/10"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#f0cce0]/75 hover:bg-white/12 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="studio-toggle-warm-light"
                    aria-pressed={state.garlandStyle === 'warm'}
                    onClick={() => handleTrayItemClick('garland-warm')}
                    title="Bật/tắt dây đèn vàng"
                    className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11.5px] font-medium transition-all ${
                      state.garlandStyle === 'warm'
                        ? 'border-[#ffe1a6]/85 bg-[#ffe07a]/22 text-[#fff3cc]'
                        : 'border-white/14 bg-white/5 text-[#ecd0e0]/85 hover:bg-white/10'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-[#ffe07a] shadow-[0_0_6px_#ffe07a]" />
                    <span>Vàng</span>
                  </button>
                  <button
                    type="button"
                    data-testid="studio-toggle-color-light"
                    aria-pressed={state.garlandStyle === 'multicolor'}
                    onClick={() => handleTrayItemClick('garland-color')}
                    title="Bật/tắt dây đèn màu"
                    className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11.5px] font-medium transition-all ${
                      state.garlandStyle === 'multicolor'
                        ? 'border-[#ffaad1]/85 bg-[#ff8ac0]/24 text-[#fff2f8]'
                        : 'border-white/14 bg-white/5 text-[#ecd0e0]/85 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: 'linear-gradient(135deg, #ff78b4 0%, #ffe27a 50%, #7ee8ff 100%)',
                      }}
                    />
                    <span>Màu</span>
                  </button>
                </div>

                {/* Clean Category Filter Row starting with "Tất cả" */}
                <div className="flex gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                  <button
                    type="button"
                    data-testid="studio-tab-all"
                    onClick={() => setActiveTab('all')}
                    className={`min-h-[30px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                      activeTab === 'all'
                        ? 'bg-[#ff96c5]/30 text-[#fff7fb] ring-1 ring-[#ffaad1]/70'
                        : 'text-[#e8c6da]/80 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    Tất cả
                  </button>
                  {ORNAMENT_CATEGORIES.map((cat) => {
                    const active = cat.id === activeTab;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        data-testid={`studio-tab-${cat.id}`}
                        onClick={() => setActiveTab(cat.id)}
                        className={`min-h-[30px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                          active
                            ? 'bg-[#ff96c5]/30 text-[#fff7fb] ring-1 ring-[#ffaad1]/70'
                            : 'text-[#e8c6da]/80 hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Easy-Find Ornament Grid (grouped cleanly in "Tất cả" mode) */}
              <div className="letter-scroll flex-1 overflow-y-auto px-3 py-2.5 md:px-4 md:py-3">
                {groupedItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <p className="text-[13px] text-[#f0d0e2]/80">
                      Không tìm thấy món đồ phù hợp với “{searchQuery}”.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveTab('all');
                      }}
                      className="mt-2.5 cursor-pointer rounded-full border border-[#ffd8e8]/35 bg-white/8 px-3.5 py-1.5 text-[12px] font-medium text-[#fff2f8] hover:bg-white/14"
                    >
                      Xem tất cả đồ
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {groupedItems.map((group) => (
                      <section key={group.category} aria-label={group.label}>
                        {activeTab === 'all' && (
                          <div className="mb-1.5 flex items-center justify-between">
                            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ffdce9]/75">
                              {group.label}
                            </h3>
                            <span className="text-[10.5px] text-[#e6c2d6]/55">
                              {group.items.length} món
                            </span>
                          </div>
                        )}
                        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-3 md:gap-2">
                          {group.items.map((item) => {
                            const isActive =
                              item.actionKind === 'garland-color'
                                ? state.garlandStyle === 'multicolor'
                                : item.actionKind === 'garland-warm'
                                  ? state.garlandStyle === 'warm'
                                  : activeToolId === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-testid={`ornament-item-${item.id}`}
                                onClick={() => handleTrayItemClick(item.id)}
                                aria-pressed={isActive}
                                className={`group flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-center transition-all active:scale-[0.95] md:min-h-[82px] md:px-2 ${
                                  isActive
                                    ? 'border-[#ffe1a6]/95 bg-white/18 shadow-[0_0_16px_rgba(255,214,170,0.26)]'
                                    : 'border-white/10 bg-white/5 hover:border-white/28 hover:bg-white/10'
                                }`}
                              >
                                <div className="h-9 w-9 transition-transform group-hover:scale-110 md:h-11 md:w-11">
                                  <OrnamentSvg id={item.id} />
                                </div>
                                <span className="line-clamp-2 text-[10.5px] font-medium leading-tight text-[#fceaf3]/95 md:text-[11px]">
                                  {item.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>

              {/* Studio Action Bar */}
              <div
                className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#14081b]/90 px-3 py-2 md:px-3.5 md:py-2.5"
                style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
              >
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'UNDO' })}
                    disabled={state.history.length === 0}
                    aria-label="Hoàn tác"
                    title="Hoàn tác"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/16 bg-white/6 text-[#fce8f2] transition-colors hover:bg-white/14 disabled:opacity-35 md:h-9 md:w-9 lg:h-10 lg:w-10"
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (state.selectedUid) {
                        dispatch({ type: 'REMOVE_ORNAMENT', uid: state.selectedUid });
                      }
                    }}
                    disabled={!state.selectedUid}
                    aria-label="Xóa phụ kiện đang chọn"
                    title="Xóa"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/16 bg-white/6 text-[#fce8f2] transition-colors hover:bg-[#e63354]/30 disabled:opacity-35 md:h-9 md:w-9 lg:h-10 lg:w-10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'RESET' });
                      setStatusNotice('Đã làm mới cây thông.');
                    }}
                    aria-label="Làm lại từ đầu"
                    title="Làm lại"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/16 bg-white/6 text-[#fce8f2] transition-colors hover:bg-white/14 md:h-9 md:w-9 lg:h-10 lg:w-10"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleFinishTree}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#ff96c5] via-[#ff7db6] to-[#f4a4c0] px-4 py-2 text-[14px] font-semibold text-[#2a0e24] shadow-[0_10px_24px_-6px_rgba(255,126,184,0.58)] transition-all hover:brightness-105 active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Hoàn thành</span>
                </button>
              </div>
            </aside>
          </div>
        ) : (
          /* SHOWCASE & DONE SCREENS */
          <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-5 text-center sm:px-8 sm:py-6">
            {/* Soft snow sparkles during celebration */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {[
                { l: '10%', t: '16%', d: '0s' },
                { l: '88%', t: '18%', d: '0.5s' },
                { l: '20%', t: '82%', d: '1.1s' },
                { l: '82%', t: '76%', d: '0.8s' },
                { l: '50%', t: '8%', d: '0.3s' },
              ].map((pt, i) => (
                <span
                  key={i}
                  className="farewell-star-twinkle absolute h-1.5 w-1.5 rounded-full bg-[#ffe8b6]"
                  style={{
                    left: pt.l,
                    top: pt.t,
                    animationDelay: pt.d,
                    boxShadow: '0 0 12px rgba(255,228,176,0.9)',
                  }}
                />
              ))}
            </div>

            {/* Exported clean PNG preview (or lit SVG while rendering) */}
            <div className="relative mb-4 w-[min(70vw,310px)] overflow-hidden rounded-2xl border border-[#ffe2eb]/40 shadow-[0_24px_70px_-14px_rgba(8,2,18,0.88),0_0_52px_rgba(255,196,226,0.3)] sm:mb-5 sm:w-[320px]">
              {exported ? (
                <img
                  src={exported.dataUrl}
                  alt="Cây thông Noel cậu vừa trang trí"
                  className="block h-auto w-full"
                />
              ) : (
                <div className="relative aspect-[1100/1040] w-full p-3">
                  <div className="relative h-full w-[83.636%]">
                    <StudioTreeSvg
                      theme={theme}
                      garlandStyle={state.garlandStyle}
                      showcaseActive
                    />
                    {state.topperId && (
                      <div className="absolute left-1/2 top-[13.5%] h-[11%] w-[12.5%] -translate-x-1/2 -translate-y-1/2">
                        <OrnamentSvg id={state.topperId} />
                      </div>
                    )}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[9.2%] left-[75.8%] w-[21%] aspect-[220/320]"
                  >
                    <CompanionSnowmanSvg />
                  </div>
                </div>
              )}
            </div>

            {isShowcase ? (
              <>
                <h3 className="font-editorial text-2xl font-semibold italic text-[#fff8fc] sm:text-[30px]">
                  Chiếc cây này thật sự đặc biệt!
                </h3>
                <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-[#f7dce9]/90 sm:text-[14.5px]">
                  Bấm nút bên dưới để lưu ảnh cây thông về máy rồi gửi cho tớ nhé ♡
                </p>

                {statusNotice && (
                  <p className="mt-2 max-w-md text-xs text-[#ffe3a8]">{statusNotice}</p>
                )}

                <div className="mt-5 flex w-full max-w-md flex-col items-center justify-center gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={triggerDownload}
                    disabled={exporting}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff96c5] via-[#ff7db6] to-[#f4a4c0] px-7 py-2.5 text-[14.5px] font-semibold text-[#2a0e24] shadow-[0_10px_24px_-6px_rgba(255,126,184,0.58)] hover:brightness-105 disabled:opacity-60 sm:w-auto"
                  >
                    <Download className="h-4 w-4" />
                    <span>Lưu ảnh gửi cho tớ</span>
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap justify-center gap-4 text-xs text-[#eccfe0]/85">
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className="min-h-[36px] underline-offset-4 hover:text-white hover:underline"
                  >
                    Tiếp tục trang trí
                  </button>
                  <button
                    type="button"
                    onClick={onCloseToLetter}
                    className="min-h-[36px] underline-offset-4 hover:text-white hover:underline"
                  >
                    Quay lại lá thư
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mb-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#ffe5a3]/20 text-[#ffe5a3]">
                  <Check className="h-4 w-4" />
                </div>
                <h3 className="font-editorial max-w-md text-2xl font-semibold italic leading-snug text-[#fff8fc] sm:text-[28px] [text-wrap:balance]">
                  Cảm ơn cậu đã dành tặng thế giới nhỏ này một cây thông thật xinh!
                </h3>
                {statusNotice && (
                  <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-[#ffe3b0]/90">
                    {statusNotice}
                  </p>
                )}

                <div className="mt-5 grid w-full max-w-md grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-center">
                  <button
                    type="button"
                    onClick={() => setMode('showcase')}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#ffd8e8]/40 bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/16"
                  >
                    Xem lại cây thông
                  </button>
                  <button
                    type="button"
                    onClick={triggerDownload}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#ffd8e8]/40 bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/16"
                  >
                    Tải ảnh về
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#ffd8e8]/40 bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/16"
                  >
                    Tiếp tục trang trí
                  </button>
                  <button
                    type="button"
                    onClick={onCloseToLetter}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-r from-[#ff96c5] to-[#f4a4c0] px-5 py-2 text-[13px] font-semibold text-[#2a0e24] hover:brightness-105"
                  >
                    Quay lại lá thư
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
