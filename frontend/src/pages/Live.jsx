import { useCallback, useEffect, useState, useRef, useMemo } from "react";
import { getLiveEvent, getSegments, nextSegment, prevSegment, endService, getMessages } from "../api";
import { getSocket } from "../socket";
import { ArrowLeft, ArrowRight, Check, Maximize2 } from "lucide-react";

// Format seconds into mm:ss, or h:mm:ss once it runs past an hour
const formatTime = (totalSeconds) => {
  const abs = Math.abs(totalSeconds);
  const h = Math.floor(abs / 3600);
  const m = String(Math.floor((abs % 3600) / 60)).padStart(2, "0");
  const s = String(abs % 60).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
};

//Helper for live service display
const normaliseSegments = (segs) =>
  segs.map((seg) => ({
    ...seg,
    teams: Array.isArray(seg.teams)
      ? seg.teams
      : seg.teams
        ? seg.teams.replace(/[{}]/g, "").split(",").map((t) => t.trim()).filter(Boolean)
        : [],
  }));

// Decode the JWT payload defensively — a malformed or tampered token
// should never crash the component render.
const decodeToken = (token) => {
  if (!token) return {};
  try {
    return JSON.parse(atob(token.split(".")[1]));
  } catch {
    return {};
  }
};

const Live = () => {
  const [event, setEvent] = useState(null);
  const [segments, setSegments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [stageMode, setStageMode] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [messages, setMessages] = useState([]);
  const timerRef = useRef(null);
  const stageRef = useRef(null);

  // Parsed once per token value rather than re-parsed on every render.
  const payload = useMemo(() => decodeToken(localStorage.getItem("token")), []);
  const isAdmin = payload.role === "admin";

  const currentIndex = event?.current_segment_index ?? 0;
  const activeSegment = segments[currentIndex] || null;
  const activeSegmentId = activeSegment?.id;
  const activeSegmentDuration = activeSegment?.duration_minutes;
  const upcomingSegments = segments.slice(currentIndex + 1);
  const completedSegments = segments.slice(0, currentIndex);
  const latestMessage = messages.length > 0 ? messages[messages.length - 1] : null;

  // Timer display logic
  const isOvertime = secondsLeft !== null && activeSegment?.duration_minutes && secondsLeft < 0;
  const isElapsed = secondsLeft !== null && !activeSegment?.duration_minutes;

  // Fetch live event + segments
  useEffect(() => {
    const init = async () => {
      try {
        const liveEvent = await getLiveEvent();
        if (!liveEvent) {
          setLoading(false);
          return;
        }
        setEvent(liveEvent);
        const segs = await getSegments(liveEvent.id);
        setSegments(normaliseSegments(segs));
      } catch (err) {
        setError(err.message || "Failed to load live service.");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // Fetch broadcast messages for the live event
  useEffect(() => {
    if (!event) {
      setMessages([]);
      return;
    }
    getMessages({ scope: "broadcast", event_id: event.id })
      .then(setMessages)
      .catch(() => {});
  }, [event, event?.id]);

  // Socket.IO — join room and listen for updates.
  // Depends only on event?.id, not the whole event object, so a socket
  // update that replaces `event` doesn't tear down and re-register these
  // listeners (which was causing join/leave spam on every update).
  useEffect(() => {
    const eventId = event?.id;
    if (!eventId) return;

    const socket = getSocket();
    socket.emit("join_service", eventId);

    const handleServiceUpdate = async ({ type, event: updatedEvent }) => {
      setEvent(updatedEvent);

      if (type === "GO_LIVE") {
        const segs = await getSegments(updatedEvent.id);
        setSegments(normaliseSegments(segs));
      }

      if (type === "END_SERVICE") {
        setEvent(null);
        setSegments([]);
      }
    };

    const handleNewMessage = (msg) => {
      if (msg.scope === "broadcast" && msg.event_id === eventId) {
        setMessages((prev) => [...prev, msg].slice(-20));
      }
    };

    socket.on("service_update", handleServiceUpdate);
    socket.on("new_message", handleNewMessage);

    return () => {
      socket.emit("leave_service", eventId);
      // Pass the exact handler reference — socket.off(event) with no
      // handler wipes out every listener on that event name, which is
      // dangerous if the socket is a shared singleton used elsewhere.
      socket.off("service_update", handleServiceUpdate);
      socket.off("new_message", handleNewMessage);
    };
  }, [event?.id]);

  // Countdown timer
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (!event?.segment_started_at || !activeSegmentId) {
      setSecondsLeft(null);
      return;
    }

    const tick = () => {
      const startedAt = new Date(event.segment_started_at).getTime();
      const now = Date.now();
      const elapsedSeconds = Math.floor((now - startedAt) / 1000);

      if (activeSegmentDuration) {
        const totalSeconds = activeSegmentDuration * 60;
        setSecondsLeft(totalSeconds - elapsedSeconds);
      } else {
        // No duration — count up (positive number = elapsed)
        setSecondsLeft(elapsedSeconds);
      }
    };

    tick();
    timerRef.current = setInterval(tick, 1000);

    return () => clearInterval(timerRef.current);
  }, [event?.segment_started_at, event?.current_segment_index, activeSegmentId, activeSegmentDuration]);

  // Exit stage mode if the browser drops fullscreen (Esc key etc.)
  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) setStageMode(false);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const enterStageMode = useCallback(async () => {
    setStageMode(true);
    try {
      await stageRef.current?.requestFullscreen?.();
    } catch {
      // Fullscreen can be blocked/unsupported (notably iOS Safari on
      // non-video elements) — stage mode still renders in-page either way.
    }
  }, []);

  const exitStageMode = useCallback(async () => {
    if (document.fullscreenElement) {
      // eslint-disable-next-line no-empty
      try { await document.exitFullscreen(); } catch {}
    }
    setStageMode(false);
  }, []);

  const handleNext = useCallback(async () => {
    if (!event || actionLoading) return;
    setActionLoading(true);
    try {
      await nextSegment(event.id);
      setError(null);
    } catch {
      setError("Failed to advance segment.");
    } finally {
      setActionLoading(false);
    }
  }, [event, actionLoading]);

  const handlePrev = useCallback(async () => {
    if (!event || actionLoading) return;
    setActionLoading(true);
    try {
      await prevSegment(event.id);
      setError(null);
    } catch {
      setError("Failed to go back.");
    } finally {
      setActionLoading(false);
    }
  }, [event, actionLoading]);

  const handleEnd = async () => {
    if (!event || actionLoading) return;
    setActionLoading(true);
    try {
      await endService(event.id);
      setError(null);
      setConfirmEnd(false);
    } catch {
      setError("Failed to end service.");
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    const handleShortcut = (e) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        if (stageMode) void exitStageMode();
        else void enterStageMode();
      }
      if (stageMode && e.key === "ArrowLeft") {
        e.preventDefault();
        void handlePrev();
      }
      if (stageMode && e.key === "ArrowRight") {
        e.preventDefault();
        void handleNext();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [stageMode, enterStageMode, exitStageMode, handlePrev, handleNext]);

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-[14px] font-medium text-ink-secondary">Checking for live service…</p>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 bg-canvas px-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-raised">
          <div className="h-3 w-3 rounded-full bg-ink-muted" />
        </div>
        <h2 className="text-[18px] font-medium tracking-tight text-ink">No live service right now</h2>
        <p className="max-w-xs text-center text-[14px] text-ink-secondary">
          This tab will update automatically when a service goes live.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-canvas pb-20 md:pb-8">

      {/* Header */}
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-2 md:px-8">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-live" />
            </span>
            <span className="text-[12px] font-medium text-live">Live</span>
          </div>
          <button
            onClick={enterStageMode}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-raised"
          >
            <Maximize2 size={16} strokeWidth={1.5} />
            Stage Mode
            <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">F</kbd>
          </button>
        </div>
        <h1 className="text-[24px] font-medium tracking-tight text-ink">{event.title}</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          {new Date(event.event_date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          {event.started_at && (
            <> · Started {new Date(event.started_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</>
          )}
        </p>
      </div>

      <div className="mx-auto grid w-full max-w-[1440px] gap-5 px-4 py-5 md:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">

        {error && (
          <div className="rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-[14px] text-danger lg:col-span-2">
            {error}
          </div>
        )}

        <div className="space-y-5">
        {/* Active segment */}
        {activeSegment ? (
          <div className="overflow-hidden rounded-xl border border-stage-line bg-stage-bg text-stage-ink">
            <div className="px-5 pt-5 pb-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[13px] font-medium text-stage-secondary">Current cue</span>

                {/* Timer */}
                {secondsLeft !== null && (
                  <span className={`text-sm font-bold tabular-nums rounded-full px-3 py-0.5 ${isOvertime
                    ? "bg-stage-danger/15 text-stage-danger"
                    : "bg-stage-raised text-stage-ink"
                    }`}>
                    {isOvertime
                      ? `${formatTime(secondsLeft)} over`
                      : isElapsed
                        ? `${formatTime(secondsLeft)} elapsed`
                        : formatTime(secondsLeft)
                    }
                  </span>
                )}
              </div>

              <h2 className="text-[24px] font-medium leading-8 tracking-tight">{activeSegment.title}</h2>
              {activeSegment.description && (
                <p className="mt-2 text-[14px] leading-relaxed text-stage-secondary">{activeSegment.description}</p>
              )}
              {activeSegment.teams?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {activeSegment.teams.map((team) => (
                    <span key={team} className="rounded-md bg-stage-raised px-2 py-1 text-[12px] font-medium text-stage-secondary">
                      {team}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface px-5 py-8 text-center">
            <p className="text-[14px] text-ink-secondary">Service is live — waiting for the first segment</p>
          </div>
        )}

        {/* Admin controls */}
        {isAdmin && (
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="mb-3 text-[13px] font-medium text-ink-secondary">Controls</p>
            <div className="flex gap-2">
              <button
                onClick={handlePrev}
                disabled={actionLoading || currentIndex === 0}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface text-[14px] font-medium text-ink disabled:opacity-40 active:scale-[0.98] transition-transform"
              >
                <ArrowLeft size={16} strokeWidth={1.5} /> Previous
                <kbd className="rounded border border-line px-1 font-mono text-[11px] text-ink-muted">←</kbd>
              </button>
              <button
                onClick={handleNext}
                disabled={actionLoading || currentIndex >= segments.length - 1}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-accent text-[14px] font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-40 active:scale-[0.98]"
              >
                Next <ArrowRight size={16} strokeWidth={1.5} />
                <kbd className="rounded border border-white/30 px-1 font-mono text-[11px] text-white/80">→</kbd>
              </button>
            </div>
            <button
              onClick={() => setConfirmEnd(true)}
              disabled={actionLoading}
              className="mt-3 h-10 w-full rounded-lg border border-danger-line text-[14px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-40 active:scale-[0.98]"
            >
              End service
            </button>
          </div>
        )}

        {/* Segment counter */}
        <div className="px-1 font-mono text-[12px] tabular-nums text-ink-muted">
          {currentIndex + 1} / {segments.length} segments
        </div>
        </div>

        <div className="space-y-5">
        {/* Upcoming segments */}
        {upcomingSegments.length > 0 && (
          <div className="space-y-2">
            <p className="px-1 text-[14px] font-medium text-ink-secondary">Up next</p>
            {upcomingSegments.map((seg, idx) => (
              <div key={seg.id} className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-raised font-mono text-[12px] tabular-nums text-ink-secondary">
                  {currentIndex + idx + 2}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[14px] font-medium text-ink">{seg.title}</p>
                  {seg.duration_minutes && (
                    <p className="mt-1 font-mono text-[12px] tabular-nums text-ink-muted">{seg.duration_minutes} min</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Completed segments */}
        {completedSegments.length > 0 && (
          <div className="space-y-2">
            <p className="px-1 text-[14px] font-medium text-ink-secondary">Completed</p>
            {completedSegments.map((seg) => (
              <div key={seg.id} className="flex items-center gap-3 rounded-xl border border-line bg-raised/60 px-4 py-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line-strong">
                  <Check size={12} strokeWidth={1.5} className="text-ink-muted" />
                </span>
                <p className="text-[14px] text-ink-secondary">{seg.title}</p>
              </div>
            ))}
          </div>
        )}
        {latestMessage && (
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="mb-2 text-[14px] font-medium text-ink-secondary">Latest broadcast</p>
            <p className="text-[14px] leading-5 text-ink">{latestMessage.content}</p>
            <p className="mt-2 font-mono text-[12px] tabular-nums text-ink-muted">{latestMessage.sender_name}</p>
          </div>
        )}
        </div>

      </div>

      {/* Stage mode overlay */}
      {stageMode && (
        <div ref={stageRef} className="fixed inset-0 z-50 flex flex-col bg-stage-bg text-stage-ink">
          <div className="flex items-center justify-between px-6 pt-5">
            <span className="font-mono text-[13px] tabular-nums text-stage-muted">
              {currentIndex + 1} / {segments.length}
            </span>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <>
                  <button
                    onClick={handlePrev}
                    disabled={actionLoading || currentIndex === 0}
                    className="rounded-lg bg-stage-raised px-3 py-2 text-[13px] font-medium text-stage-ink disabled:opacity-30"
                  >
                    <ArrowLeft size={16} strokeWidth={1.5} /> Previous
                  </button>
                  <button
                    onClick={handleNext}
                    disabled={actionLoading || currentIndex >= segments.length - 1}
                    className="rounded-lg bg-stage-raised px-3 py-2 text-[13px] font-medium text-stage-ink disabled:opacity-30"
                  >
                    Next <ArrowRight size={16} strokeWidth={1.5} />
                  </button>
                </>
              )}
              <button
                onClick={exitStageMode}
                className="rounded-lg border border-stage-line px-3 py-2 text-[13px] font-medium text-stage-secondary"
              >
                Exit
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center">
            {secondsLeft !== null ? (
              <span
                className={`font-mono text-[500] tabular-nums leading-none ${isOvertime ? "text-stage-danger" : "text-stage-ink"}`}
                style={{ fontSize: "min(28vw, 260px)" }}
              >
                {isOvertime ? `+${formatTime(secondsLeft)}` : formatTime(secondsLeft)}
              </span>
            ) : (
              <span className="text-2xl font-medium text-stage-muted">No timer set</span>
            )}
          </div>

          <div className="px-8 pb-6 text-center">
            <h2 className="text-4xl font-medium tracking-tight text-stage-ink md:text-6xl">
              {activeSegment?.title || "—"}
            </h2>
          </div>

          <div className="flex min-h-16 items-center justify-center border-t border-stage-line bg-stage-surface px-8 py-5">
            {latestMessage ? (
              <p className="text-center text-[14px] text-stage-secondary">
                <span className="font-medium text-stage-ink">{latestMessage.sender_name}: </span>
                {latestMessage.content}
              </p>
            ) : (
              <p className="text-[14px] text-stage-muted">No messages</p>
            )}
            {confirmEnd && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 px-6">
                <div role="dialog" aria-modal="true" aria-labelledby="end-service-title" className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-panel">
                  <h2 id="end-service-title" className="mb-2 text-[18px] font-medium text-ink">End this service?</h2>
                  <p className="mb-6 text-[14px] text-ink-secondary">The live session will close for everyone</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirmEnd(false)} className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink">Keep live</button>
                    <button type="button" onClick={handleEnd} disabled={actionLoading} className="h-10 flex-1 rounded-lg bg-danger text-[14px] font-medium text-white disabled:opacity-50">{actionLoading ? "Ending..." : "End service"}</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Live;