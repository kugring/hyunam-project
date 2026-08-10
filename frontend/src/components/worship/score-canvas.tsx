import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type Stroke = {
  color: string;
  /** 페이지 기준 0~1 정규화 좌표. 해상도·회전이 달라도 같은 자리에 찍힌다. */
  points: Array<{ x: number; y: number }>;
};

/**
 * 흰 악보 위에서 구분되는 4색이면 충분하다. 어두운 UI 위가 아니라 종이 위다.
 *
 * 값은 토큰(`--worship-pen-*`)에 두고 여기서는 이름만 든다. hex를 컴포넌트에
 * 박으면 토큰이 진실 원천이 아니게 되고 게이트도 막는다.
 */
export const PEN_COLORS = [
  { value: 'var(--worship-pen-red)', label: '빨강' },
  { value: 'var(--worship-pen-blue)', label: '파랑' },
  { value: 'var(--worship-pen-green)', label: '초록' },
  { value: 'var(--worship-pen-black)', label: '검정' },
] as const;

/** canvas `strokeStyle`은 CSS 변수를 못 읽는다. 계산된 값으로 바꿔 준다. */
function resolveColor(value: string): string {
  const match = /^var\((--[\w-]+)\)$/.exec(value.trim());
  if (match === null) return value;
  const resolved = getComputedStyle(document.documentElement)
    .getPropertyValue(match[1]!)
    .trim();
  return resolved === '' ? value : resolved;
}

/**
 * 악보 주석 캔버스.
 *
 * tldraw·Excalidraw를 쓰지 않는다 — 무한 캔버스라 "악보 페이지 좌표에 고정된 주석"과
 * 모델이 맞지 않는다. Yjs 같은 CRDT도 쓰지 않는다 — 주석은 append-only 스트로크라
 * 동시 편집 충돌이 원래 없다. Pointer Events로 직접 그린다(워십재설계 §6).
 *
 * 좌표는 0~1로 저장한다. 태블릿·PC·화면 회전으로 렌더 크기가 달라져도 자리가 유지된다.
 */
export function ScoreCanvas({
  strokes,
  color,
  onStrokeEnd,
  className,
}: {
  strokes: Stroke[];
  color: string;
  onStrokeEnd: (stroke: Stroke) => void;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const [, forceRedraw] = useState(0);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const context = canvas.getContext('2d');
    if (context === null) return;

    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineWidth = 3;

    const all = drawingRef.current === null ? strokes : [...strokes, drawingRef.current];
    for (const stroke of all) {
      if (stroke.points.length === 0) continue;
      context.strokeStyle = resolveColor(stroke.color);
      context.beginPath();
      stroke.points.forEach((point, index) => {
        const x = point.x * width;
        const y = point.y * height;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
    }
  }, [strokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    // 캔버스 픽셀 크기를 표시 크기에 맞춘다. 안 맞추면 그림이 늘어난다.
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);
      redraw();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [redraw]);

  useEffect(redraw, [redraw]);

  function toNormalized(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  return (
    <canvas
      ref={canvasRef}
      className={cn('absolute inset-0 h-full w-full touch-none', className)}
      // 그리는 중에는 페이지가 스크롤되면 안 된다.
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drawingRef.current = { color, points: [toNormalized(event)] };
        forceRedraw((n) => n + 1);
      }}
      onPointerMove={(event) => {
        if (drawingRef.current === null) return;
        drawingRef.current.points.push(toNormalized(event));
        redraw();
      }}
      onPointerUp={(event) => {
        const stroke = drawingRef.current;
        drawingRef.current = null;
        event.currentTarget.releasePointerCapture(event.pointerId);
        // 스트로크 하나가 완성될 때만 저장한다. 그리는 중 좌표는 휘발성이다.
        if (stroke !== null && stroke.points.length > 1) onStrokeEnd(stroke);
        forceRedraw((n) => n + 1);
      }}
      onPointerCancel={() => {
        drawingRef.current = null;
        forceRedraw((n) => n + 1);
      }}
    />
  );
}

export function PenPicker({
  color,
  onChange,
  onUndo,
  canUndo,
}: {
  color: string;
  onChange: (value: string) => void;
  onUndo: () => void;
  canUndo: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">펜</span>
      {PEN_COLORS.map((pen) => (
        <button
          key={pen.value}
          type="button"
          aria-label={`${pen.label} 펜${color === pen.value ? ' (선택됨)' : ''}`}
          aria-pressed={color === pen.value}
          onClick={() => onChange(pen.value)}
          // 악기 잡은 손으로 누르므로 48px 이상.
          className={cn(
            'h-12 w-12 rounded-full border-2 transition-transform',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            color === pen.value ? 'scale-110 border-foreground' : 'border-transparent',
          )}
          style={{ backgroundColor: pen.value }}
        />
      ))}
      {/* 실수로 그은 선은 한 번에 되돌릴 수 있어야 한다. */}
      <Button type="button" size="md" variant="outline" onClick={onUndo} disabled={!canUndo}>
        되돌리기
      </Button>
    </div>
  );
}
