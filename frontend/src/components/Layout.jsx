import { createElement, useState, useEffect } from "react";
import { Menu, Home, Film, MessageSquare, Users, Radio, User } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import NavBar from "./NavBar";
import Sidebar from "./Sidebar";
import { getLiveEvent } from "../api";
import { getSocket } from "../socket";

const BrandMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="shrink-0 text-accent"
  >
    <rect x="1.5" y="1.5" width="13" height="13" rx="3" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="8" cy="8" r="2.25" fill="currentColor" />
  </svg>
);

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const location = useLocation();
  const isMessages = location.pathname === "/messages";

  useEffect(() => {
    const checkLive = async () => {
      try {
        const liveEvent = await getLiveEvent();
        setIsLive(!!liveEvent);
      } catch {
        setIsLive(false);
      }
    };
    checkLive();
  }, []);

  useEffect(() => {
    const socket = getSocket();
    socket.emit("join_general");

    const handleServiceUpdate = ({ type }) => {
      if (type === "GO_LIVE") setIsLive(true);
      if (type === "END_SERVICE") setIsLive(false);
    };

    socket.on("service_update", handleServiceUpdate);
    return () => socket.off("service_update", handleServiceUpdate);
  }, []);

  const NAV_ITEMS = [
    { label: "Home", icon: Home, path: "/" },
    { label: "Events", icon: Film, path: "/events" },
    ...(isLive ? [{ label: "Live", icon: Radio, path: "/live" }] : []),
    { label: "Messages", icon: MessageSquare, path: "/messages" },
    { label: "Members", icon: Users, path: "/members" },
  ];

  const isRouteActive = (path) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Mobile header */}
      <header className="flex md:hidden items-center justify-between h-14 px-4 flex-shrink-0 bg-surface border-b border-line sticky top-0 z-30">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-raised transition-colors duration-150 ease-ui"
        >
          <Menu size={18} strokeWidth={1.5} />
        </button>
        <Link to="/" className="flex items-center gap-2 text-[16px] font-medium tracking-[-0.01em] text-ink">
          <BrandMark />
          <span>EpiskopOS</span>
        </Link>
        <div className="w-8" aria-hidden="true" />
      </header>

      {/* Desktop top nav */}
      <nav
        aria-label="Primary"
        className="hidden md:flex items-center h-14 bg-surface border-b border-line flex-shrink-0 sticky top-0 z-30"
      >
        <div className="w-full max-w-[1440px] mx-auto px-8 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-[16px] font-medium tracking-[-0.01em] text-ink">
            <BrandMark />
            <span>EpiskopOS</span>
          </Link>

          <div className="flex items-center gap-1">
            {NAV_ITEMS.map(({ label, icon, path }) => {
              const isActive = isRouteActive(path);
              return (
                <Link
                  key={label}
                  to={path}
                  className={`flex items-center gap-2 h-8 px-3 rounded-lg text-[14px] font-medium transition-colors duration-150 ease-ui ${
                    isActive
                      ? "bg-accent-soft text-accent"
                      : "text-ink-secondary hover:text-ink hover:bg-raised"
                  }`}
                >
                  {createElement(icon, {
                    size: 16,
                    strokeWidth: 1.5,
                    className: isActive ? "text-accent" : "text-ink-muted",
                  })}
                  <span>{label}</span>
                  {label === "Live" && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-live animate-live-dot"
                      aria-label="Live now"
                    />
                  )}
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex items-center gap-2 h-8 pl-1 pr-3 rounded-lg text-[14px] font-medium text-ink-secondary hover:text-ink hover:bg-raised transition-colors duration-150 ease-ui"
          >
            <span className="w-6 h-6 rounded-full bg-raised border border-line flex items-center justify-center">
              <User size={14} strokeWidth={1.5} className="text-ink-secondary" />
            </span>
            <span>Account</span>
          </button>
        </div>
      </nav>

      {/* Main content */}
      <main className={`min-h-0 flex-1 ${
        isMessages
          ? "overflow-hidden pb-16 md:pb-0"
          : "overflow-y-auto pb-20 md:pb-8"
      }`}>
        {children}
      </main>

      {/* Mobile bottom nav */}
      <NavBar isLive={isLive} />
    </div>
  );
}