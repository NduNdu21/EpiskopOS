import { useEffect, useState } from "react";
import { getMe, updateProfile } from "../api";
import { User, Pencil, CheckCircle, AlertCircle, X } from "lucide-react";

const Profile = () => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({ name: "" });
    const [status, setStatus] = useState({ saving: false, error: "", success: "" });

    useEffect(() => {
        getMe()
            .then(data => {
                setUser(data);
                setForm({ name: data.name || "" });
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    const startEditing = () => {
        setForm({ name: user?.name || "" });
        setStatus({ saving: false, error: "", success: "" });
        setEditing(true);
    };

    const cancelEditing = () => {
        setEditing(false);
        setStatus({ saving: false, error: "", success: "" });
    };

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) {
            setStatus({ saving: false, error: "Name is required", success: "" });
            return;
        }
        setStatus({ saving: true, error: "", success: "" });
        try {
            const updated = await updateProfile({ name: form.name.trim() });
            setUser(updated);
            setStatus({ saving: false, error: "", success: "Profile updated" });
            setEditing(false);
        } catch (err) {
            setStatus({ saving: false, error: err.message || "Failed to update profile", success: "" });
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-full items-center justify-center bg-canvas text-[14px] text-ink-secondary">
                Loading profile...
            </div>
        );
    }

    return (
        <div className="min-h-full bg-canvas px-6 py-6 md:px-8">
            <div className="mx-auto w-full max-w-[960px] rounded-xl border border-line bg-surface p-6 md:p-8">
                <div className="mb-8 flex items-center justify-between">
                    <h1 className="text-[28px] font-medium tracking-tight text-ink">Profile</h1>
                    {!editing && (
                        <button
                            onClick={startEditing}
                            className="flex h-9 items-center gap-2 rounded-lg border border-line-strong px-3 text-[14px] font-medium text-ink-secondary transition-colors hover:bg-raised hover:text-ink"
                        >
                            <Pencil size={16} strokeWidth={1.5} />
                            Edit
                        </button>
                    )}
                </div>

                <div className="mb-8 flex flex-col items-start gap-4 border-b border-line pb-8 md:flex-row md:items-center">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-line-strong bg-raised">
                        <User size={24} strokeWidth={1.5} className="text-ink-secondary" />
                    </div>
                    <div>
                        <h2 className="text-[18px] font-medium text-ink">{user?.name || "Unknown user"}</h2>
                        <p className="mt-1 text-[14px] text-ink-secondary capitalize">{user?.role || "No role assigned"}</p>
                    </div>
                </div>

                {editing ? (
                    <form onSubmit={handleSave} className="space-y-4">
                        <div>
                            <label className="mb-2 block text-[13px] font-medium text-ink-secondary">Name</label>
                            <input
                                type="text"
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                required
                                className="w-full rounded-lg border border-line-strong bg-raised px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-[13px] font-medium text-ink-secondary">Username</label>
                            <p className="rounded-lg border border-line bg-raised px-4 py-3 text-[14px] text-ink">{user?.username}</p>
                            <p className="mt-2 text-[12px] text-ink-muted">Your username cannot be changed here</p>
                        </div>

                        {status.error && (
                            <div className="flex items-center gap-2 text-[14px] text-danger">
                                <AlertCircle size={16} strokeWidth={1.5} />
                                <span>{status.error}</span>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={status.saving}
                                className="h-10 rounded-lg bg-accent px-4 text-[14px] font-medium text-white transition-colors duration-150 ease-ui hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {status.saving ? "Saving..." : "Save Changes"}
                            </button>
                            <button
                                type="button"
                                onClick={cancelEditing}
                                className="flex h-10 items-center gap-2 rounded-lg border border-line-strong px-4 text-[14px] font-medium text-ink-secondary transition-colors hover:bg-raised hover:text-ink"
                            >
                                <X size={16} strokeWidth={1.5} />
                                Cancel
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="rounded-lg border border-line bg-raised p-4">
                            <p className="mb-1 text-[13px] font-medium text-ink-secondary">Username</p>
                            <p className="text-[14px] text-ink">{user?.username}</p>
                        </div>
                        <div className="rounded-lg border border-line bg-raised p-4">
                            <p className="mb-1 text-[13px] font-medium text-ink-secondary">Account status</p>
                            <p className="text-[14px] text-ink capitalize">{user?.status || "Active"}</p>
                        </div>
                        {status.success && (
                            <div className="flex items-center gap-2 text-[14px] text-positive">
                                <CheckCircle size={16} strokeWidth={1.5} />
                                <span>{status.success}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Profile;