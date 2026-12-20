import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Calendar, Clock, MapPin, ArrowRight } from "lucide-react";
import { getCurrentAndNext, getMe, getMessages, getEvents, getSegments } from "../api";
import WelcomeTour from "../components/WelcomeTour";

const formatServiceDate = (event) => {
  if (!event) return null;
  const date = new Date(event.event_date);
  const dateStr = date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  let timeStr = "";
  if (event.start_time) {
    const [h, m] = event.start_time.split(":").map(Number);
    timeStr = ` · ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  return `${dateStr}${timeStr}`;
};

const formatTodayHeading = () =>
  new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

const formatDateTime = (ts) => {
  const d = new Date(ts);
  return `${d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })} · ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};

const TEAM_FROM_ROLE = {
  sound: "sound",
  lighting: "lighting",
  media: "media",
};

const ROLE_LABELS = {
  admin: "Admin",
  sound: "Sound team",
  lighting: "Lighting team",
  media: "Media team",
};

const TEAM_LABELS = {
  sound: "Sound team",
  lighting: "Lighting team",
  media: "Media team",
};

const countEventsThisWeek = (events) => {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return events.filter((e) => {
    const d = new Date(e.event_date);
    return d >= monday && d <= sunday;
  }).length;
};

const StatCard = ({ label, value, meta, loading }) => (
  <div className="bg-surface border border-line rounded-xl p-5 flex flex-col gap-3">
    <p className="text-[13px] text-ink-secondary leading-5">{label}</p>
    <p className="text-[32px] leading-none font-medium tabular-nums tracking-[-0.02em] text-ink">
      {loading ? "—" : value ?? 0}
    </p>
    <p className="text-[12px] leading-4 text-ink-muted">{meta}</p>
  </div>
);

const MessageCard = ({ title, accent = false, loading, message, emptyText }) => (
  <div
    className={`bg-surface border border-line rounded-xl p-5 hover:bg-raised/60 transition-colors duration-150 ease-ui ${
      accent ? "border-l-2 border-l-accent" : ""
    }`}
  >
    <div className="flex items-center justify-between gap-3 mb-2">
      <p className="text-[13px] font-medium text-ink-secondary">{title}</p>
      {message && (
        <span className="text-[12px] font-mono tabular-nums text-ink-muted shrink-0">
          {formatDateTime(message.created_at)}
        </span>
      )}
    </div>
    {loading ? (
      <p className="text-[14px] text-ink-muted">Loading</p>
    ) : message ? (
      <>
        <p className="text-[14px] text-ink leading-5 line-clamp-3">
          {message.content}
        </p>
        <p className="text-[12px] text-ink-muted mt-3">{message.sender_name}</p>
      </>
    ) : (
      <p className="text-[14px] text-ink-muted">{emptyText}</p>
    )}
  </div>
);

const HomePage = () => {
  const [user, setUser] = useState(null);
  const [currentLive, setCurrentLive] = useState(null);
  const [upNext, setUpNext] = useState(null);
  const [latestBroadcast, setLatestBroadcast] = useState(null);
  const [latestTeamMsg, setLatestTeamMsg] = useState(null);
  const [loading, setLoading] = useState(true);

  const [totalMembers, setTotalMembers] = useState(null);
  const [nextSegmentCount, setNextSegmentCount] = useState(null);
  const [eventsThisWeek, setEventsThisWeek] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [showTour, setShowTour] = useState(
    !localStorage.getItem("episkopos_tour_seen")
  );

  useEffect(() => {
    Promise.all([getMe(), getCurrentAndNext()])
      .then(([userData, eventData]) => {
        setUser(userData);
        setCurrentLive(eventData?.current || null);
        setUpNext(eventData?.upNext || null);

        const userTeam = TEAM_FROM_ROLE[userData?.role] || null;

        getMessages({ scope: "broadcast" })
          .then((msgs) => {
            if (msgs?.length) setLatestBroadcast(msgs[msgs.length - 1]);
          })
          .catch(() => {});

        if (userTeam) {
          getMessages({ scope: "team", team_target: userTeam })
            .then((msgs) => {
              if (msgs?.length) setLatestTeamMsg(msgs[msgs.length - 1]);
            })
            .catch(() => {});
        }

        if (eventData?.upNext?.id) {
          getSegments(eventData.upNext.id)
            .then((segs) => setNextSegmentCount(segs.length))
            .catch(() => setNextSegmentCount(0));
        } else {
          setNextSegmentCount(0);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_BASE;
    const token = localStorage.getItem("token");

    Promise.all([
      fetch(`${API_BASE}/users`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => r.json()),
      getEvents(),
    ])
      .then(([users, events]) => {
        setTotalMembers(Array.isArray(users) ? users.length : 0);
        setEventsThisWeek(Array.isArray(events) ? countEventsThisWeek(events) : 0);
      })
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, []);

  const userTeam = TEAM_FROM_ROLE[user?.role] || null;
  const roleLabel = ROLE_LABELS[user?.role] || null;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6 md:py-8 animate-fade-rise">
      {showTour && <WelcomeTour onDismiss={() => setShowTour(false)} />}

      {/* Context header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6 md:mb-8">
        <div>
          <h1 className="text-[28px] md:text-[32px] leading-[1.15] font-medium tracking-[-0.02em] text-ink">
            {formatTodayHeading()}
          </h1>
          <p className="text-[14px] text-ink-secondary mt-1">
            {user?.name
              ? `${user.name}${roleLabel ? ` · ${roleLabel}` : ""}`
              : loading
                ? "Loading workspace"
                : "Workspace overview"}
          </p>
        </div>

        <Link
          to="/events"
          className="inline-flex items-center gap-2 self-start sm:self-auto h-9 px-4 rounded-lg border border-line-strong bg-surface text-[14px] font-medium text-ink hover:bg-raised active:scale-[0.98] transition-[background-color,transform] duration-150 ease-ui"
        >
          <span>View events</span>
          <ArrowRight size={16} strokeWidth={1.5} className="text-ink-muted" />
        </Link>
      </div>

      {/* Live service console strip — shown only while broadcasting */}
      {currentLive && (
        <Link
          to="/live"
          className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-stage-bg border border-stage-line rounded-xl p-5 hover:bg-stage-surface transition-colors duration-150 ease-ui"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-live animate-live-dot shrink-0" />
              <span className="text-[12px] font-mono text-stage-secondary">
                Live service
              </span>
            </div>
            <p className="text-[18px] font-medium text-stage-ink truncate">
              {currentLive.title}
            </p>
          </div>
          <span className="inline-flex items-center gap-2 self-start sm:self-auto h-9 px-4 rounded-lg bg-stage-ink text-stage-bg text-[14px] font-medium shrink-0">
            <span>Open console</span>
            <ArrowRight size={16} strokeWidth={1.5} />
          </span>
        </Link>
      )}

      {/* Compact stat row — visible on mobile and desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          label="Events this week"
          value={eventsThisWeek}
          meta="Monday to Sunday"
          loading={statsLoading}
        />
        <StatCard
          label="Segments in next service"
          value={nextSegmentCount}
          meta={upNext?.title || "No upcoming service"}
          loading={loading}
        />
        <StatCard
          label="Team members"
          value={totalMembers}
          meta="Across this organisation"
          loading={statsLoading}
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Primary column */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-surface border border-line rounded-xl p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-[13px] font-medium text-ink-secondary">
                Next service
              </h2>
              {upNext?.id && (
                <Link
                  to={`/events/${upNext.id}`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:text-accent-hover transition-colors duration-150 ease-ui"
                >
                  <span>Open run sheet</span>
                  <ArrowRight size={14} strokeWidth={1.5} />
                </Link>
              )}
            </div>

            {loading ? (
              <p className="text-[14px] text-ink-muted">Loading</p>
            ) : upNext ? (
              <>
                <p className="text-[20px] leading-7 font-medium text-ink">
                  {upNext.title}
                </p>
                <div className="mt-4 flex flex-col gap-2 text-[14px] text-ink-secondary">
                  <div className="flex items-center gap-2">
                    <Calendar size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
                    <span className="font-mono text-[13px] tabular-nums">
                      {formatServiceDate(upNext)}
                    </span>
                  </div>
                  {upNext.location && (
                    <div className="flex items-center gap-2">
                      <MapPin size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
                      <span>{upNext.location}</span>
                    </div>
                  )}
                  {upNext.duration_hours && (
                    <div className="flex items-center gap-2">
                      <Clock size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
                      <span className="font-mono text-[13px] tabular-nums">
                        {upNext.duration_hours} hr
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="text-[14px] text-ink-muted">No upcoming services</p>
            )}
          </div>

          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-[13px] font-medium text-ink-secondary mb-4">
              Your assignment
            </h2>
            {loading ? (
              <p className="text-[14px] text-ink-muted">Loading</p>
            ) : roleLabel && user?.role !== "volunteer" ? (
              <>
                <p className="text-[18px] leading-7 font-medium text-ink">
                  {roleLabel}
                </p>
                <p className="text-[14px] text-ink-secondary mt-1">
                  {upNext ? `Scheduled for ${upNext.title}` : "Ready for the next service"}
                </p>
              </>
            ) : (
              <p className="text-[14px] text-ink-muted">No assignment yet</p>
            )}
          </div>
        </div>

        {/* Feed column */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <Link to="/messages" className="block">
            <MessageCard
              title="Latest broadcast"
              accent
              loading={loading}
              message={latestBroadcast}
              emptyText="No broadcasts yet"
            />
          </Link>
          {(loading || userTeam) && (
            <Link to="/messages" className="block">
              <MessageCard
                title={userTeam ? TEAM_LABELS[userTeam] || "Team messages" : "Team messages"}
                loading={loading}
                message={latestTeamMsg}
                emptyText="No team messages yet"
              />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default HomePage;