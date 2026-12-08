import { useRef, useState, type PointerEvent } from "react";
import { ArrowUp, Camera, Feather, Sparkles, Wind } from "lucide-react";

interface TouchControlsProps {
  visible: boolean;
  nearbyLabel: string | null;
  onStickMove: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onSprintChange: (sprinting: boolean) => void;
  onJump: () => void;
  onAscendChange: (ascending: boolean) => void;
  onInteract: () => void;
  onSnapPhoto: () => void;
}

const STICK_MAX_RADIUS = 44;

export function TouchControls({
  visible,
  nearbyLabel,
  onStickMove,
  onCameraDrag,
  onSprintChange,
  onJump,
  onAscendChange,
  onInteract,
  onSnapPhoto,
}: TouchControlsProps) {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_MAX_RADIUS) {
      dx = (dx / dist) * STICK_MAX_RADIUS;
      dy = (dy / dist) * STICK_MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy, active: true });
    onStickMove(dx / STICK_MAX_RADIUS, dy / STICK_MAX_RADIUS);
  };

  return (
    <>
      <div
        className="touch-look-zone"
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          lookPointerId.current = e.pointerId;
          lastLook.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLook.current.x;
          const dy = e.clientY - lastLook.current.y;
          lastLook.current = { x: e.clientX, y: e.clientY };
          onCameraDrag(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        aria-hidden="true"
      />

      <div
        ref={stickRef}
        className={`virtual-stick ${knob.active ? "active" : ""}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          stickPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current === e.pointerId) updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          stickPointerId.current = null;
          setKnob({ x: 0, y: 0, active: false });
          onStickMove(0, 0);
        }}
        onPointerCancel={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          stickPointerId.current = null;
          setKnob({ x: 0, y: 0, active: false });
          onStickMove(0, 0);
        }}
        aria-label="Movement thumbstick"
      >
        <div className="virtual-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>

      <div className="touch-action-cluster">
        {nearbyLabel && (
          <button type="button" className="touch-action-btn primary" onClick={onInteract}>
            <Sparkles size={18} />
            <span>Interact</span>
          </button>
        )}
        <button type="button" className="touch-action-btn primary" onClick={onJump}>
          <ArrowUp size={18} />
          <span>Jump</span>
        </button>
        <button
          type="button"
          className="touch-action-btn"
          onPointerDown={() => onAscendChange(true)}
          onPointerUp={() => onAscendChange(false)}
          onPointerLeave={() => onAscendChange(false)}
          onPointerCancel={() => onAscendChange(false)}
        >
          <Feather size={18} />
          <span>Fly</span>
        </button>
        <button type="button" className="touch-action-btn" onClick={onSnapPhoto}>
          <Camera size={18} />
          <span>Snap</span>
        </button>
        <button
          type="button"
          className="touch-action-btn"
          onPointerDown={() => onSprintChange(true)}
          onPointerUp={() => onSprintChange(false)}
          onPointerLeave={() => onSprintChange(false)}
          onPointerCancel={() => onSprintChange(false)}
        >
          <Wind size={18} />
          <span>Run</span>
        </button>
      </div>
    </>
  );
}
