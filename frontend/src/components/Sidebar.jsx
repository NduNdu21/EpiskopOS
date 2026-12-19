import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { User, Settings, LogOut, X } from "lucide-react";
import { getMe } from "../api";

const ROLE_LABELS = {
  admin: "Admin",
  sound: "Sound team",
  lighting: "Lighting team",
  media: "Media team",
};

const Sidebar = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (isOpen) {
      getMe()
        .then(setUser)
        .catch(() => setUser(null));
    }
  }, [isOpen]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    navigate("/login");
  };

  const initials = user?.name
    ? user.name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        aria-hidden={!isOpen}
        className={`fixed inset-0 bg-ink/30 z-40 transition-opacity duration-300 ease-ui ${
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Drawer panel */}
      <aside
        aria-label="Account menu"
        aria-hidden={!isOpen}
        className={`fixed top-0 left-0 h-full w-64 bg-surface border-r border-line z-50 shadow-panel transform transition-transform duration-300 ease-ui flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between h-14 px-4 border-b border-line flex-shrink-0">
          <span className="text-[14px] font-medium text-ink">Account</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-raised transition-colors duration-150 ease-ui"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        {/* User summary */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-line">
          <div className="w-10 h-10 rounded-full bg-raised border border-line flex items-center justify-center text-[13px] font-medium text-ink shrink-0">
            {initials || <User size={16} strokeWidth={1.5} className="text-ink-muted" />}
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-ink truncate">
              {user?.name || "Loading"}
            </p>
            <p className="text-[13px] text-ink-muted truncate">
              {ROLE_LABELS[user?.role] || user?.username || ""}
            </p>
          </div>
        </div>

        {/* Navigation rows */}
        <div className="flex-1 p-2 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              navigate("/profile");
              onClose();
            }}
            className="flex items-center gap-2 h-9 px-3 rounded-lg text-[14px] font-medium text-ink-secondary hover:text-ink hover:bg-raised transition-colors duration-150 ease-ui text-left"
          >
            <User size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => {
              navigate("/settings");
              onClose();
            }}
            className="flex items-center gap-2 h-9 px-3 rounded-lg text-[14px] font-medium text-ink-secondary hover:text-ink hover:bg-raised transition-colors duration-150 ease-ui text-left"
          >
            <Settings size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
            <span>Settings</span>
          </button>
        </div>

        <div className="p-2 border-t border-line">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 h-9 px-3 rounded-lg text-[14px] font-medium text-ink-secondary hover:text-danger hover:bg-danger-soft transition-colors duration-150 ease-ui text-left"
          >
            <LogOut size={16} strokeWidth={1.5} className="shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
