import { createElement } from "react";
import { useLocation, Link } from "react-router-dom";
import { Home, Film, MessageSquare, Users, Radio } from "lucide-react";

export default function NavBar({ isLive }) {
  const location = useLocation();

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
    <nav
      aria-label="Mobile"
      className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-surface border-t border-line flex justify-around items-center px-2 md:hidden"
    >
      {NAV_ITEMS.map(({ label, icon, path }) => {
        const isActive = isRouteActive(path);
        return (
          <Link
            key={label}
            to={path}
            className={`flex flex-col items-center justify-center gap-1 min-w-[56px] h-12 rounded-lg transition-colors duration-150 ease-ui ${
              isActive ? "text-accent" : "text-ink-muted hover:text-ink"
            }`}
          >
            <div className="relative flex items-center justify-center">
              {createElement(icon, { size: 18, strokeWidth: 1.5 })}
              {label === "Live" && (
                <span className="absolute -top-1 -right-2 w-1.5 h-1.5 rounded-full bg-live animate-live-dot" />
              )}
            </div>
            <span className="text-[12px] leading-4 font-medium">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}