import { useState, useEffect } from "react";
import { Lock, Bell, BellOff, CheckCircle, AlertCircle } from "lucide-react";
import { updatePassword, subscribePush, unsubscribePush } from "../api";

const Settings = () => {
    const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
    const [status, setStatus] = useState({ loading: false, error: "", success: "" });
    const [pushStatus, setPushStatus] = useState("checking"); // checking | unsupported | off | on | error
    const [pushLoading, setPushLoading] = useState(false);

    useEffect(() => {
        const check = async () => {
            if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
                setPushStatus("unsupported");
                return;
            }
            const reg = await navigator.serviceWorker.ready;
            const existing = await reg.pushManager.getSubscription();
            setPushStatus(existing ? "on" : "off");
        };
        check();
    }, []);

    const handleChange = (e) => {
        setPasswords({ ...passwords, [e.target.name]: e.target.value });
        setStatus({ loading: false, error: "", success: "" });
    };

    const handlePasswordUpdate = async (e) => {
        e.preventDefault();

        if (passwords.new !== passwords.confirm) {
            setStatus({ loading: false, error: "New passwords do not match", success: "" });
            return;
        }
        if (passwords.new.length < 8) {
            setStatus({ loading: false, error: "New password must be at least 8 characters", success: "" });
            return;
        }
        if (passwords.new === passwords.current) {
            setStatus({ loading: false, error: "New password must be different from current password", success: "" });
            return;
        }

        setStatus({ loading: true, error: "", success: "" });
        try {
            await updatePassword({ currentPassword: passwords.current, newPassword: passwords.new });
            setStatus({ loading: false, error: "", success: "Password updated successfully" });
            setPasswords({ current: "", new: "", confirm: "" });
        } catch (err) {
            setStatus({ loading: false, error: err.message || "Failed to update password", success: "" });
        }
    };

    function urlBase64ToUint8Array(base64String) {
        const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
        const rawData = atob(base64);
        return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
    }

    const handleEnablePush = async () => {
        setPushLoading(true);
        try {
            const reg = await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY),
            });
            await subscribePush(sub);
            setPushStatus("on");
        } catch (err) {
            console.error("Push subscribe failed:", err);
            setPushStatus("error");
        } finally {
            setPushLoading(false);
        }
    };

    const handleDisablePush = async () => {
        setPushLoading(true);
        try {
            const reg = await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.getSubscription();
            if (sub) {
                await unsubscribePush(sub.endpoint);
                await sub.unsubscribe();
            }
            setPushStatus("off");
        } catch (err) {
            console.error("Push unsubscribe failed:", err);
            setPushStatus("error");
        } finally {
            setPushLoading(false);
        }
    };

    return (
        <div className="min-h-full bg-canvas px-6 py-6 md:px-8">
            <div className="mx-auto w-full max-w-[960px] rounded-xl border border-line bg-surface p-6 md:p-8">
                <h1 className="mb-8 text-[28px] font-medium tracking-tight text-ink">Settings</h1>

                <section className="mb-8 border-b border-line pb-8">
                    <div className="mb-4 flex items-center gap-2">
                        <Bell className="text-ink-muted" size={18} strokeWidth={1.5} />
                        <h2 className="text-[16px] font-medium text-ink">Notifications</h2>
                    </div>

                    {pushStatus === "unsupported" && (
                        <p className="text-[14px] text-ink-secondary">
                            Push notifications aren't supported on this browser. On iOS, add this site to your Home Screen first (iOS 16.4+).
                        </p>
                    )}

                    {pushStatus === "checking" && (
                        <p className="text-[14px] text-ink-secondary">Checking notification status…</p>
                    )}

                    {(pushStatus === "on" || pushStatus === "off" || pushStatus === "error") && (
                        <div className="flex items-center justify-between gap-4">
                            <p className="text-[14px] text-ink-secondary">
                                {pushStatus === "on"
                                    ? "You'll be notified for live events, segment changes, and reminders."
                                    : "Turn on notifications for live events, segment changes, and reminders."}
                            </p>
                            <button
                                onClick={pushStatus === "on" ? handleDisablePush : handleEnablePush}
                                disabled={pushLoading}
                                className="flex h-10 shrink-0 items-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-medium text-white transition-colors duration-150 ease-ui hover:bg-accent-hover disabled:opacity-50"
                            >
                                {pushStatus === "on" ? <BellOff size={16} strokeWidth={1.5} /> : <Bell size={16} strokeWidth={1.5} />}
                                {pushLoading ? "…" : pushStatus === "on" ? "Turn off" : "Turn on"}
                            </button>
                        </div>
                    )}

                    {pushStatus === "error" && (
                        <p className="mt-2 text-[14px] text-danger">Something went wrong. Try again</p>
                    )}
                </section>

                <section>
                    <div className="mb-4 flex items-center gap-2">
                        <Lock className="text-ink-muted" size={18} strokeWidth={1.5} />
                        <h2 className="text-[16px] font-medium text-ink">Security</h2>
                    </div>

                    <form onSubmit={handlePasswordUpdate} className="flex flex-col gap-4">
                        <input
                            type="password"
                            name="current"
                            placeholder="Current password"
                            value={passwords.current}
                            onChange={handleChange}
                            required
                            className="w-full rounded-lg border border-line-strong bg-raised px-4 py-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20"
                        />
                        <input
                            type="password"
                            name="new"
                            placeholder="New password"
                            value={passwords.new}
                            onChange={handleChange}
                            required
                            className="w-full rounded-lg border border-line-strong bg-raised px-4 py-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20"
                        />
                        <input
                            type="password"
                            name="confirm"
                            placeholder="Confirm new password"
                            value={passwords.confirm}
                            onChange={handleChange}
                            required
                            className="w-full rounded-lg border border-line-strong bg-raised px-4 py-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20"
                        />

                        {status.error && (
                            <div className="flex items-center gap-2 text-[14px] text-danger">
                                <AlertCircle size={16} strokeWidth={1.5} />
                                <span>{status.error}</span>
                            </div>
                        )}
                        {status.success && (
                            <div className="flex items-center gap-2 text-[14px] text-positive">
                                <CheckCircle size={16} strokeWidth={1.5} />
                                <span>{status.success}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={status.loading}
                            className="mt-2 h-10 w-full self-start rounded-lg bg-accent px-4 text-[14px] font-medium text-white transition-colors duration-150 ease-ui hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
                        >
                            {status.loading ? "Updating..." : "Update password"}
                        </button>
                    </form>
                </section>
            </div>
        </div>
    );
};

export default Settings;