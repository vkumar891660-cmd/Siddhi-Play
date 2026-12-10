import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Move, X, ZoomIn } from 'lucide-react';

interface ThumbnailCropModalProps {
  isOpen: boolean;
  targetLabel: string;
  initialImageUrl?: string;
  onClose: () => void;
  onSave: (croppedDataUrl: string) => void;
}

export function ThumbnailCropModal({
  isOpen,
  targetLabel,
  initialImageUrl,
  onClose,
  onSave,
}: ThumbnailCropModalProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(initialImageUrl || null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setImageSrc(initialImageUrl || null);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    }
  }, [isOpen, initialImageUrl]);

  useEffect(() => {
    if (!imageSrc) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      drawCropPreview();
    };
    img.src = imageSrc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageSrc]);

  const drawCropPreview = () => {
    const canvas = previewCanvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 280;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);

    const minDim = Math.min(img.width, img.height);
    const baseScale = size / minDim;
    const scale = baseScale * zoom;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const x = (size - drawW) / 2 + offsetX;
    const y = (size - drawH) / 2 + offsetY;

    ctx.fillStyle = '#071128';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, x, y, drawW, drawH);
  };

  useEffect(() => {
    drawCropPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, offsetX, offsetY]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageSrc(reader.result);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmSave = () => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !imgRef.current) return;
    // Export at clean 512x512 resolution
    const out = document.createElement('canvas');
    out.width = 512;
    out.height = 512;
    const outCtx = out.getContext('2d');
    if (!outCtx) return;
    outCtx.drawImage(canvas, 0, 0, 512, 512);
    const dataUrl = out.toDataURL('image/jpeg', 0.9);
    onSave(dataUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Thumbnail Cropper"
    >
      <div className="glass-surface w-full max-w-md rounded-3xl p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold truncate">Custom Artwork</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {targetLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
            aria-label="Close artwork editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div
            className="relative w-[240px] h-[240px] rounded-2xl overflow-hidden border border-blue-400/30 bg-[#071128] touch-none select-none cursor-grab active:cursor-grabbing shadow-xl"
            onPointerDown={(e) => {
              if (!imgRef.current) return;
              setDragging(true);
              dragStart.current = {
                x: e.clientX,
                y: e.clientY,
                ox: offsetX,
                oy: offsetY,
              };
            }}
            onPointerMove={(e) => {
              if (!dragging || !dragStart.current) return;
              setOffsetX(dragStart.current.ox + (e.clientX - dragStart.current.x));
              setOffsetY(dragStart.current.oy + (e.clientY - dragStart.current.y));
            }}
            onPointerUp={() => setDragging(false)}
            onPointerLeave={() => setDragging(false)}
          >
            <canvas ref={previewCanvasRef} className="w-full h-full block" />
            {/* Circular disc crop guide */}
            <div className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-sky-300/60 shadow-[0_0_0_9999px_rgba(4,9,24,0.35)]" />
          </div>

          <div className="w-full space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5" /> Drag image to reposition
              </span>
              <span className="font-mono-tabular">{Math.round(zoom * 100)}%</span>
            </div>

            <div className="flex items-center gap-3">
              <ZoomIn className="w-4 h-4 text-sky-400 shrink-0" />
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                aria-label="Zoom artwork"
                className="siddhi-slider w-full bg-slate-300 dark:bg-slate-700 rounded-full"
              />
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-3 w-full pt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-3d-glass min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ImagePlus className="w-4 h-4 text-sky-500 dark:text-sky-400" />
              Choose Photo
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={!imageSrc}
              className="btn-3d-primary min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              Save Cover
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
