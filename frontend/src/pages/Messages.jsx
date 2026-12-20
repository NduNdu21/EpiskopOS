import { useEffect, useRef, useState } from "react";
import { getMessages, sendMessage, getMe, getLiveEvent } from "../api";
import { getSocket } from "../socket";
import { Send } from "lucide-react";

const TEAM_FROM_ROLE = {
  sound: "sound",
  lighting: "lighting",
  media: "media",
};

const TEAM_LABELS = {
  sound: "Sound team",
  lighting: "Lighting team",
  media: "Media team",
  admin: "Admin",
};

const ALL_TEAMS = ["sound", "lighting", "media"];

const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

const Messages = () => {
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState("");
  const [scope, setScope] = useState("broadcast");
  const [teamTarget, setTeamTarget] = useState("");
  const [filterScope, setFilterScope] = useState("all");
  const [loading, setLoading] = useState(true);
  const [liveEventId, setLiveEventId] = useState(null);
  const feedRef = useRef(null);

  // Derive role-based flags once user is loaded
  const userRole = user?.role || null;
  const userTeam = TEAM_FROM_ROLE[userRole] || null;
  const adminUser = userRole === "admin" || userRole === "team_lead";
  const scopeTargets = adminUser ? ALL_TEAMS : userTeam ? [userTeam] : [];
  const filterChips = adminUser
    ? ["all", "broadcast", ...ALL_TEAMS]
    : ["all", "broadcast"];

  // Fetch user once on mount
  useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => {});
  }, []);

  // Track whether a service is currently live, so broadcasts sent from
  // here can be tied to it (Live.jsx's stage mode only shows broadcasts
  // matching event_id — see fetchData/handleSend below).
  useEffect(() => {
    getLiveEvent()
      .then((event) => setLiveEventId(event?.id || null))
      .catch(() => {});
  }, []);

  // Join socket rooms once user is known
  useEffect(() => {
    if (!userRole) return;
    const socket = getSocket();
    socket.emit("join_rooms", { role: userRole });

    socket.on("new_message", (msg) => {
      const visible =
        msg.scope === "broadcast" ||
        adminUser ||
        msg.team_target === userTeam;

      if (visible) {
        setMessages((prev) =>
          prev.find((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      }
    });

    // GO_LIVE and END_SERVICE are both emitted to general:${orgId}, which
    // every socket auto-joins on connect — no extra room join needed here.
    socket.on("service_update", ({ type, event: updatedEvent }) => {
      if (type === "GO_LIVE") setLiveEventId(updatedEvent.id);
      if (type === "END_SERVICE") setLiveEventId(null);
    });

    return () => {
      socket.off("new_message");
      socket.off("service_update");
    };
  }, [userRole, adminUser, userTeam]);

  // Fetch messages when filter changes (and once user is ready)
  useEffect(() => {
    if (!userRole) return;
    const fetchMessages = async () => {
      setLoading(true);
      try {
        const params = {};
        if (filterScope === "broadcast") {
          params.scope = "broadcast";
        } else if (filterScope !== "all") {
          params.scope = "team";
          params.team_target = filterScope;
        }
        const data = await getMessages(params);
        setMessages(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [filterScope, userRole]);

  // Auto-scroll feed to bottom on new messages
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!content.trim()) return;
    const payload = {
      content: content.trim(),
      scope,
      team_target:
        scope === "team" ? teamTarget || userTeam : undefined,
      event_id: scope === "broadcast" ? liveEventId || undefined : undefined,
    };
    setContent("");
    try {
      await sendMessage(payload);
    } catch (err) {
      console.error("Send failed:", err);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface md:flex-row">
      <nav aria-label="Message channels" className="flex shrink-0 gap-2 overflow-x-auto border-b border-line bg-canvas px-4 py-3 md:w-56 md:flex-col md:gap-1 md:border-b-0 md:border-r md:px-3 md:py-4">
        {filterChips.map((chip) => (
          <button
            key={chip}
            onClick={() => setFilterScope(chip)}
            className={`h-9 shrink-0 rounded-lg border px-3 text-left text-[13px] font-medium transition-colors ${
              filterScope === chip
                ? "border-accent/20 bg-accent-soft text-accent"
                : "border-transparent text-ink-secondary hover:bg-raised hover:text-ink"
            }`}
          >
            {chip === "all"
              ? "All messages"
              : chip === "broadcast"
                ? "Broadcast"
                : TEAM_LABELS[chip] || chip}
          </button>
        ))}
      </nav>

      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          ref={feedRef}
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 md:px-6"
        >
          {loading ? (
            <p className="mt-8 text-center text-[14px] text-ink-muted">
              Loading messages
            </p>
          ) : messages.length === 0 ? (
            <p className="mt-8 text-center text-[14px] text-ink-muted">
              No messages yet
            </p>
          ) : (
            messages.map((msg) => {
            const isMine = msg.sender_id === user?.id;
            const isBroadcast = msg.scope === "broadcast";
            const senderTeam = TEAM_FROM_ROLE[msg.sender_role] || msg.sender_role;

            if (isBroadcast) {
              return (
                <div
                  key={msg.id}
                  className="rounded-xl border border-line border-l-2 border-l-accent bg-surface px-4 py-3"
                >
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <div className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
                    <span className="text-[13px] font-medium text-ink">
                      {msg.sender_name}
                    </span>
                    <span
                      className="rounded-md bg-raised px-2 py-1 text-[12px] text-ink-secondary"
                    >
                      {TEAM_LABELS[msg.sender_role] || msg.sender_role}
                    </span>
                    <span className="ml-auto text-[12px] text-ink-muted">
                      Broadcast
                    </span>
                  </div>
                  <p className="pl-4 text-[14px] leading-5 text-ink">{msg.content}</p>
                  <p className="mt-2 pl-4 font-mono text-[12px] tabular-nums text-ink-muted">
                    {formatTime(msg.created_at)}
                  </p>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex max-w-[80%] flex-col gap-1 ${
                  isMine ? "self-end items-end" : "self-start items-start"
                }`}
              >
                {!isMine && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-medium text-ink-secondary">
                      {msg.sender_name}
                    </span>
                    <span
                      className="rounded-md bg-raised px-2 py-1 text-[12px] text-ink-secondary"
                    >
                      {TEAM_LABELS[senderTeam] || senderTeam}
                    </span>
                  </div>
                )}
                <div
                  className={`rounded-xl px-3 py-2 text-[14px] leading-5 ${
                    isMine
                      ? "bg-accent text-white"
                      : "border border-line bg-surface text-ink"
                  }`}
                >
                  {msg.content}
                </div>
                <span className="px-1 font-mono text-[12px] tabular-nums text-ink-muted">
                  {formatTime(msg.created_at)}{msg.team_target && ` · ${TEAM_LABELS[msg.team_target] || msg.team_target}`}
                </span>
              </div>
            );
            })
          )}
        </div>

        <div className="shrink-0 border-t border-line bg-surface px-4 py-3 md:px-6">
        <div className="mb-2 flex flex-wrap gap-2">
          <button
            onClick={() => setScope("broadcast")}
            className={`h-8 rounded-lg border px-3 text-[12px] font-medium transition-colors ${
              scope === "broadcast"
                ? "border-accent/20 bg-accent-soft text-accent"
                : "border-line text-ink-secondary hover:bg-raised"
            }`}
          >
            Broadcast
          </button>
          {scopeTargets.map((team) => (
            <button
              key={team}
              onClick={() => {
                setScope("team");
                setTeamTarget(team);
              }}
              className={`h-8 rounded-lg border px-3 text-[12px] font-medium transition-colors ${
                scope === "team" &&
                (teamTarget === team ||
                  (!teamTarget && userTeam === team))
                  ? "border-accent/20 bg-accent-soft text-accent"
                  : "border-line text-ink-secondary hover:bg-raised"
              }`}
            >
              {TEAM_LABELS[team] || team}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <textarea
            rows={1}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message…"
            className="min-h-10 flex-1 resize-none rounded-lg border border-line-strong bg-raised px-3 py-2 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20"
          />
          <button
            onClick={handleSend}
            disabled={!content.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
          >
            <Send size={16} strokeWidth={1.5} />
          </button>
        </div>
        </div>
      </section>
    </div>
  );
};

export default Messages;