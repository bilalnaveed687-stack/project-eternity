import { useEffect, useRef, useState } from "react";
import { Hand, HelpCircle, X } from "lucide-react";
import {
  GESTURE_CONTROL_MAP,
  HandGestureController,
  type HandGestureStatus,
} from "../input/handGestureController";

interface HandGestureHudProps {
  enabled: boolean;
  onToggle: () => void;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onCameraDelta: (dx: number, dy: number) => void;
  onZoomDelta: (delta: number) => void;
  onJump: () => void;
  onAscendChange: (ascending: boolean) => void;
  onPinchClick: (normX: number, normY: number) => void;
  onPhoto: () => void;
}

export function HandGestureHud({
  enabled,
  onToggle,
  onMove,
  onCameraDelta,
  onZoomDelta,
  onJump,
  onAscendChange,
  onPinchClick,
  onPhoto,
}: HandGestureHudProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<HandGestureController | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [sensitivity, setSensitivity] = useState(0.72);
  const [status, setStatus] = useState<HandGestureStatus>({
    active: false,
    loading: false,
    gesture: "none",
    label: "Hand control off",
    error: null,
    cursor: null,
  });

  const cbRef = useRef({ onMove, onCameraDelta, onZoomDelta, onJump, onAscendChange, onPinchClick, onPhoto });
  cbRef.current = { onMove, onCameraDelta, onZoomDelta, onJump, onAscendChange, onPinchClick, onPhoto };

  useEffect(() => {
    if (!enabled) {
      setStatus((prev) => ({ ...prev, active: false, cursor: null }));
      return;
    }
    const videoEl = videoRef.current;
    const canvasEl = canvasRef.current;
    if (!videoEl || !canvasEl) return;
    setShowGuide(true);

    const ctrl = new HandGestureController({
      onMove: (x, y, s) => cbRef.current.onMove(x, y, s),
      onCameraDelta: (dx, dy) => cbRef.current.onCameraDelta(dx, dy),
      onZoomDelta: (d) => cbRef.current.onZoomDelta(d),
      onJump: () => cbRef.current.onJump(),
      onAscendChange: (asc) => cbRef.current.onAscendChange(asc),
      onPinchClick: (nx, ny) => cbRef.current.onPinchClick(nx, ny),
      onPhoto: () => cbRef.current.onPhoto(),
      onStatusChange: (next) => setStatus(next),
    });
    ctrl.setSensitivity(sensitivity);
    ctrlRef.current = ctrl;
    void ctrl.start(videoEl, canvasEl);
    return () => {
      ctrl.stop();
      ctrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  useEffect(() => {
    ctrlRef.current?.setSensitivity(sensitivity);
  }, [sensitivity]);

  return (
    <>
      {enabled && status.cursor && (
        <div
          className={`hand-cursor-ring ${status.cursor.pinching ? "pinching" : ""}`}
          style={{
            left: `${Math.round(status.cursor.x * 100)}vw`,
            top: `${Math.round(status.cursor.y * 100)}vh`,
          }}
        />
      )}

      <div className="gesture-hud-wrap">
        {showGuide && (
          <div className="gesture-guide-card" role="dialog" aria-label="2-Hand Touchscreen Controls">
            <div className="gesture-guide-head">
              <span>2-Hand Touchscreen Controls</span>
              <button
                type="button"
                className="gesture-close-mini"
                onClick={() => setShowGuide(false)}
                aria-label="Close gesture guide"
              >
                <X size={14} />
              </button>
            </div>
            <div className="gesture-guide-list">
              {GESTURE_CONTROL_MAP.map((item) => (
                <div
                  key={item.id}
                  className={`gesture-guide-row ${status.gesture === item.id ? "highlight" : ""}`}
                >
                  <strong>
                    <span className="gesture-emoji">{item.emoji}</span> {item.name}
                  </strong>
                  <span>{item.handShape}</span>
                  <em>→ {item.action}</em>
                </div>
              ))}
            </div>
          </div>
        )}

        {enabled && (
          <div className="gesture-preview-card">
            <video ref={videoRef} playsInline muted className="gesture-hidden-video" />
            <canvas ref={canvasRef} width={240} height={180} className="gesture-canvas" />
            <div className="gesture-status-bar">
              <span className={`gesture-dot ${status.active ? "live" : ""}`} />
              <span className="gesture-status-label">{status.error ?? status.label}</span>
            </div>
            <label className="gesture-sens-row">
              <span>Calmness / Speed: {Math.round(sensitivity * 100)}%</span>
              <input
                type="range"
                min={0.25}
                max={1.4}
                step={0.05}
                value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))}
              />
            </label>
          </div>
        )}

        <div className="gesture-toolbar">
          <button
            type="button"
            className="icon-pill gesture-help-btn"
            onClick={() => setShowGuide((prev) => !prev)}
            aria-label="Show Hand Gesture Controls Guide"
            title="Hand Gesture Controls Guide"
          >
            <HelpCircle size={16} />
          </button>
          <button
            type="button"
            className={`gesture-toggle-btn ${enabled ? "active" : ""}`}
            onClick={onToggle}
            title="Play hands-free using 2-hand touchscreen gestures"
          >
            <Hand size={16} />
            <span>{enabled ? "Hand Control: ON" : "Hand Control"}</span>
          </button>
        </div>
      </div>
    </>
  );
}
