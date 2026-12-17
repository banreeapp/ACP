import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eraser, Maximize2, PenTool, Undo2, X } from 'lucide-react';

interface SignaturePadProps {
  label: string;
  value: string;
  onChange: (dataUrl: string) => void;
}

interface Point {
  x: number;
  y: number;
}

function drawSmoothSegment(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  strokeWidth = 2.6
) {
  if (points.length === 0) return;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, strokeWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length - 1; i += 1) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

export function SignaturePad({ label, value, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<Point[]>([]);
  const historyRef = useRef<string[]>([]);

  const [hasStroke, setHasStroke] = useState(Boolean(value));
  const [canUndo, setCanUndo] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [modalDraft, setModalDraft] = useState(value);

  const paintDataUrlToCanvas = useCallback(
    (canvas: HTMLCanvasElement | null, dataUrl: string) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = dataUrl;
    },
    []
  );

  useEffect(() => {
    setHasStroke(Boolean(value));
    paintDataUrlToCanvas(canvasRef.current, value);
  }, [value, paintDataUrlToCanvas]);

  useEffect(() => {
    if (expanded) {
      setModalDraft(value);
      window.requestAnimationFrame(() => {
        paintDataUrlToCanvas(modalCanvasRef.current, value);
      });
    }
  }, [expanded, value, paintDataUrlToCanvas]);

  const getPoint = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ): Point => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startStroke = (
    e: React.PointerEvent<HTMLCanvasElement>,
    targetCanvas: HTMLCanvasElement | null,
    isModal: boolean
  ) => {
    if (!targetCanvas) return;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    // Save pre-stroke snapshot for undo
    if (!isModal) {
      const snapshot = hasStroke ? targetCanvas.toDataURL('image/png') : '';
      historyRef.current = [...historyRef.current.slice(-9), snapshot];
      setCanUndo(true);
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getPoint(e, targetCanvas);
    currentStrokeRef.current = [pt];
    drawSmoothSegment(ctx, currentStrokeRef.current, isModal ? 3.4 : 2.6);
    if (!isModal) setHasStroke(true);
  };

  const moveStroke = (
    e: React.PointerEvent<HTMLCanvasElement>,
    targetCanvas: HTMLCanvasElement | null,
    baseImage: string,
    isModal: boolean
  ) => {
    if (!isDrawingRef.current || !targetCanvas) return;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    const pt = getPoint(e, targetCanvas);
    currentStrokeRef.current.push(pt);

    const prevPts = currentStrokeRef.current;
    if (prevPts.length >= 3) {
      const p1 = prevPts[prevPts.length - 3];
      const p2 = prevPts[prevPts.length - 2];
      const p3 = prevPts[prevPts.length - 1];
      const mid1X = (p1.x + p2.x) / 2;
      const mid1Y = (p1.y + p2.y) / 2;
      const mid2X = (p2.x + p3.x) / 2;
      const mid2Y = (p2.y + p3.y) / 2;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = isModal ? 3.4 : 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(mid1X, mid1Y);
      ctx.quadraticCurveTo(p2.x, p2.y, mid2X, mid2Y);
      ctx.stroke();
    } else if (prevPts.length === 2) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = isModal ? 3.4 : 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prevPts[0].x, prevPts[0].y);
      ctx.lineTo(prevPts[1].x, prevPts[1].y);
      ctx.stroke();
    } else {
      void baseImage;
    }
  };

  const endStroke = (
    targetCanvas: HTMLCanvasElement | null,
    isModal: boolean
  ) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    currentStrokeRef.current = [];
    if (!targetCanvas) return;
    const dataUrl = targetCanvas.toDataURL('image/png');
    if (isModal) {
      setModalDraft(dataUrl);
    } else {
      setHasStroke(true);
      onChange(dataUrl);
    }
  };

  const handleUndo = () => {
    if (historyRef.current.length === 0) return;
    const prevSnapshot = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    setCanUndo(historyRef.current.length > 0);
    setHasStroke(Boolean(prevSnapshot));
    paintDataUrlToCanvas(canvasRef.current, prevSnapshot);
    onChange(prevSnapshot);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    historyRef.current = [];
    setCanUndo(false);
    setHasStroke(false);
    onChange('');
  };

  const handleClearModal = () => {
    const canvas = modalCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setModalDraft('');
  };

  const handleConfirmModal = () => {
    const canvas = modalCanvasRef.current;
    if (!canvas) {
      setExpanded(false);
      return;
    }
    // Scale down cleanly to standard 440x140 signature dimensions for compact storage
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 440;
    exportCanvas.height = 140;
    const exportCtx = exportCanvas.getContext('2d');
    if (exportCtx && modalDraft) {
      exportCtx.drawImage(canvas, 0, 0, 440, 140);
      const compactUrl = exportCanvas.toDataURL('image/png');
      onChange(compactUrl);
      setHasStroke(true);
    } else {
      onChange('');
      setHasStroke(false);
    }
    setExpanded(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0"
            title="ขยายเต็มหน้าจอสำหรับเซ็นบนแท็บเล็ตหรือมือถือ"
          >
            <Maximize2 className="w-3 h-3" />
            ขยายเพื่อเซ็น
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap shrink-0"
            title="ย้อนกลับ 1 เส้น"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!hasStroke}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Eraser className="w-3.5 h-3.5" />
            ล้างลายเซ็น
          </button>
        </div>
      </div>

      <div className="relative rounded-lg border border-slate-300 bg-white overflow-hidden">
        {/* Baseline guide beneath transparent canvas */}
        <div className="pointer-events-none absolute inset-x-6 bottom-6 border-b border-dashed border-slate-200" />
        <canvas
          ref={canvasRef}
          width={440}
          height={140}
          onPointerDown={(e) => startStroke(e, canvasRef.current, false)}
          onPointerMove={(e) => moveStroke(e, canvasRef.current, value, false)}
          onPointerUp={() => endStroke(canvasRef.current, false)}
          onPointerCancel={() => endStroke(canvasRef.current, false)}
          className="relative z-10 w-full h-36 touch-none cursor-crosshair block"
        />
        {!hasStroke && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-xs text-slate-400">
            <PenTool className="w-3.5 h-3.5" />
            <span>ใช้นิ้ว ปากกาสไตลัส หรือเมาส์เซ็นชื่อในกรอบนี้</span>
          </div>
        )}
      </div>

      {/* Expanded Full-Width Touchscreen Signing Modal */}
      {expanded && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">{label}</h4>
                <p className="text-xs text-slate-500">
                  ใช้นิ้วหรือปากกาสไตลัสลงลายมือชื่อบนหน้าจอ แล้วกดยืนยัน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="ปิดหน้าต่างลงนาม"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative rounded-xl border-2 border-slate-300 bg-white overflow-hidden">
              <div className="pointer-events-none absolute inset-x-10 bottom-10 border-b border-dashed border-slate-300" />
              <canvas
                ref={modalCanvasRef}
                width={880}
                height={280}
                onPointerDown={(e) => startStroke(e, modalCanvasRef.current, true)}
                onPointerMove={(e) => moveStroke(e, modalCanvasRef.current, modalDraft, true)}
                onPointerUp={() => endStroke(modalCanvasRef.current, true)}
                onPointerCancel={() => endStroke(modalCanvasRef.current, true)}
                className="relative z-10 w-full h-56 sm:h-64 touch-none cursor-crosshair block"
              />
              {!modalDraft && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-400">
                  <PenTool className="w-4 h-4" />
                  <span>ลงลายมือชื่อบริเวณเส้นประด้านล่าง</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleClearModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                <Eraser className="w-3.5 h-3.5" />
                ล้างลายเซ็น
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-lg"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmModal}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Check className="w-4 h-4" />
                  ยืนยันลายเซ็น
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
