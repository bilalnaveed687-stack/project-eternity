import { useEffect, useMemo, useRef, useState } from "react";
import { Play, SkipForward, Subtitles, Volume2, VolumeX } from "lucide-react";
import { assetUrl } from "../utils/assetUrl";

interface SubtitleScene {
  scene: number;
  start: number;
  end: number;
  text: string;
}

interface IntroPlayerProps {
  subtitlesEnabled: boolean;
  onToggleSubtitles: () => void;
  onFinish: () => void;
}

export function IntroPlayer({
  subtitlesEnabled,
  onToggleSubtitles,
  onFinish,
}: IntroPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [videoMissing, setVideoMissing] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [caption, setCaption] = useState("");
  const [scenes, setScenes] = useState<SubtitleScene[]>([]);
  const [buffering, setBuffering] = useState(false);

  // Pick a stream that the device can decode smoothly: 720p for phones / small screens / TVs on slow links.
  const videoSrc = useMemo(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    const slowLink = Boolean(conn?.saveData) || /(^|-)2g|3g/.test(conn?.effectiveType ?? "");
    const smallScreen = Math.max(window.screen.width, window.screen.height) * (window.devicePixelRatio || 1) < 1600;
    return assetUrl(slowLink || smallScreen ? "/media/intro-web-720.mp4" : "/media/intro-web-1080.mp4");
  }, []);

  useEffect(() => {
    fetch(assetUrl("/media/subtitles.json"))
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { scenes?: SubtitleScene[] } | null) => {
        if (data?.scenes) setScenes(data.scenes);
      })
      .catch(() => {
        /* Fallback when offline before subtitles cached */
      });
  }, []);

  const handleComplete = () => {
    if (fadingOut) return;
    setFadingOut(true);
    window.setTimeout(onFinish, 650);
  };

  const handleBegin = () => {
    setStarted(true);
    const el = videoRef.current;
    if (el) {
      el.currentTime = 0;
      el.muted = muted;
      void el.play().catch(() => {
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => setVideoMissing(true));
      });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.key === "Back" || e.keyCode === 10009 || e.keyCode === 461) {
        handleComplete();
      } else if (!started && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        handleBegin();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, fadingOut]);

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || !subtitlesEnabled) {
      setCaption("");
      return;
    }
    const t = el.currentTime;
    const active = scenes.find((item) => t >= item.start && t <= item.end);
    setCaption(active?.text ?? "");
  };

  return (
    <div className={`intro-overlay ${fadingOut ? "intro-fade-out" : ""}`}>
      {!videoMissing ? (
        <video
          ref={videoRef}
          className="intro-video"
          src={videoSrc}
          playsInline
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onCanPlay={() => setBuffering(false)}
          onEnded={handleComplete}
          onError={() => setVideoMissing(true)}
        />
      ) : (
        <div className="intro-fallback">
          <div className="intro-fallback-stars" />
          <p className="intro-kicker">AETHERION · THE EVERLIGHT</p>
          <h1>PROJECT ETERNITY</h1>
          <p className="intro-tagline">Every star holds a story.</p>
          <button type="button" className="btn-gold" autoFocus onClick={handleComplete}>
            Enter Elysium
          </button>
        </div>
      )}

      {!started && !videoMissing && (
        <div className="intro-gate">
          <p className="intro-kicker">OPENING CINEMATIC</p>
          <h1>PROJECT ETERNITY</h1>
          <p className="intro-tagline">Every star holds a story.</p>
          <div className="intro-gate-actions">
            <button type="button" className="btn-gold" autoFocus onClick={handleBegin}>
              <Play size={18} /> Begin Journey
            </button>
            <button type="button" className="btn-ghost" onClick={handleComplete}>
              <SkipForward size={18} /> Skip to Elysium
            </button>
          </div>
        </div>
      )}

      {started && !videoMissing && (
        <>
          {buffering && <div className="intro-buffering">Loading…</div>}
          {subtitlesEnabled && caption && (
            <div className="intro-subtitle" role="status" aria-live="polite">
              {caption}
            </div>
          )}
          <div className="intro-controls">
            <button
              type="button"
              className="icon-pill"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                if (videoRef.current) videoRef.current.muted = next;
              }}
              aria-label={muted ? "Unmute intro" : "Mute intro"}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              type="button"
              className={`icon-pill ${subtitlesEnabled ? "active" : ""}`}
              onClick={onToggleSubtitles}
              aria-label="Toggle subtitles"
            >
              <Subtitles size={18} />
            </button>
            <button type="button" className="btn-ghost compact" onClick={handleComplete}>
              <SkipForward size={16} /> Skip
            </button>
          </div>
        </>
      )}
    </div>
  );
}
