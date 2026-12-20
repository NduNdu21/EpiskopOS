import { useEffect, useState } from 'react';
import { getMe } from '../api';
import { Radio, X } from 'lucide-react';

const ROLE_LABELS = {
    admin: 'Admin',
    sound: 'Sound team',
    lighting: 'Lighting team',
    media: 'Media team',
};

const ROLE_COLORS = {
    admin: 'bg-accent-soft text-accent',
    sound: 'bg-raised text-ink-secondary',
    lighting: 'bg-raised text-ink-secondary',
    media: 'bg-raised text-ink-secondary',
};

const API = import.meta.env.VITE_API_BASE;

async function apiFetch(path, options = {}) {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {}),
        },
    });
    if (res.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/login';
    }
    return res;
}

export default function Members() {
    const [me, setMe] = useState(null);
    const isAdmin = me?.role === 'admin';

    const [users, setUsers] = useState([]);
    const [attendance, setAttendance] = useState({});
    const [liveEventId, setLiveEventId] = useState(null);
    const [filterRole, setFilterRole] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(null); // user id to confirm

    useEffect(() => {
        fetchAll();
    }, []);

    async function fetchAll() {
        setLoading(true);
        try {
            const uRes = await apiFetch('/users');
            const uData = await uRes.json();
            const meData = await getMe();
            setUsers(uData);
            setMe(meData);

            const eRes = await apiFetch('/events/live');
            if (eRes.ok && eRes.headers.get('content-type')?.includes('application/json')) {
                const liveEvent = await eRes.json();
                if (liveEvent?.id) {
                    setLiveEventId(liveEvent.id);
                    const aRes = await apiFetch(`/attendance?event_id=${liveEvent.id}`);
                    if (aRes.ok) setAttendance(await aRes.json());
                }
            }
        } catch (err) {
            console.error('fetchAll failed:', err);
        } finally {
            setLoading(false);
        }
    }

    async function handleRoleChange(userId, newRole) {
        const res = await apiFetch(`/users/${userId}/role`, {
            method: 'PATCH',
            body: JSON.stringify({ role: newRole }),
        });
        if (res.ok) {
            const updated = await res.json();
            setUsers(prev =>
                prev.map(u => (u.id === updated.id ? { ...u, role: updated.role } : u))
            );
        }
    }

    async function handleDelete(userId) {
        const res = await apiFetch(`/users/${userId}`, { method: 'DELETE' });
        if (res.ok) {
            setUsers(prev => prev.filter(u => u.id !== userId));
            setConfirmDelete(null);
        }
    }

    async function handleApprove(userId) {
        const res = await apiFetch(`/users/${userId}/approve`, { method: "PATCH" });
        if (res.ok) {
            const updated = await res.json();
            setUsers((prev) =>
                prev.map((u) => (u.id === updated.id ? { ...u, status: "approved" } : u))
            );
        }
    }

    async function handleAttendance(userId, present) {
        if (!liveEventId) return;
        const res = await apiFetch('/attendance', {
            method: 'POST',
            body: JSON.stringify({ event_id: liveEventId, user_id: userId, present }),
        });
        if (res.ok) {
            setAttendance(prev => ({ ...prev, [userId]: present }));
        }
    }

    // group users by role for admin view
    const grouped = users
        .filter((u) => u.status !== "pending")
        .reduce((acc, u) => {
            const r = u.role;
            if (!acc[r]) acc[r] = [];
            acc[r].push(u);
            return acc;
        }, {});

    const roleOrder = ['admin', 'sound', 'lighting', 'media'];

    const filteredRoles =
        filterRole === 'all' ? roleOrder : roleOrder.filter(r => r === filterRole);

    if (loading) {
        return (
            <div className="flex min-h-64 items-center justify-center text-[14px] text-ink-secondary">
                Loading members...
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex min-h-64 items-center justify-center text-[14px] text-danger">{error}</div>

        );
    }

    return (
        <>
            <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8">
                <h1 className="mb-1 text-[28px] font-medium tracking-tight text-ink">Members</h1>
                {liveEventId && isAdmin && (
                    <p className="mb-4 inline-flex items-center gap-2 text-[13px] font-medium text-ink-secondary">
                        <Radio size={16} strokeWidth={1.5} className="text-live" />
                        Live service · attendance tracking active
                    </p>
                )}

                {/* Filter — admin only */}
                {isAdmin && (
                    <div className="mb-6 flex flex-wrap gap-2">
                        {['all', ...roleOrder].map(r => (
                            <button
                                key={r}
                                onClick={() => setFilterRole(r)}
                                className={`h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors ${filterRole === r
                                    ? 'border-accent bg-accent-soft text-accent'
                                    : 'border-line-strong bg-surface text-ink-secondary hover:bg-raised'
                                    }`}
                            >
                                {r === 'all' ? 'All' : ROLE_LABELS[r]}
                            </button>
                        ))}
                    </div>
                )}


                {(() => {
                    const pending = users.filter((u) => u.status === "pending");
                    if (!pending.length) return null;
                    return (
                        <div className="mb-8">
                            <h2 className="mb-3 text-[14px] font-medium text-ink">
                                Awaiting approval
                            </h2>
                            <div className="flex flex-col gap-3">
                                {pending.map((user) => {
                                    const initials = user.name
                                        .split(" ")
                                        .map((w) => w[0])
                                        .join("")
                                        .slice(0, 2)
                                        .toUpperCase();
                                    return (
                                        <div
                                            key={user.id}
                                            className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4"
                                        >
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised text-[13px] font-medium text-ink-secondary">
                                                {initials}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="truncate text-[14px] font-medium text-ink">{user.name}</p>
                                                <p className="mt-0.5 text-[13px] text-ink-secondary">{ROLE_LABELS[user.role]}</p>
                                            </div>
                                            <button
                                                onClick={() => handleApprove(user.id)}
                                                className="h-8 shrink-0 rounded-lg bg-accent px-3 text-[13px] font-medium text-white hover:bg-accent-hover"
                                            >
                                                Approve
                                            </button>
                                            <button
                                                onClick={() => setConfirmDelete(user.id)}
                                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                                                aria-label="Reject user"
                                            >
                                                <X size={16} strokeWidth={1.5} />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}


                {/* Groups */}
                {isAdmin ? (
                    filteredRoles.map(role => {
                        const group = grouped[role] || [];
                        if (group.length === 0) return null;
                        return (
                            <div key={role} className="mb-8">
                                <h2 className="mb-3 text-[14px] font-medium text-ink">
                                    {ROLE_LABELS[role] === 'Admin' ? 'Administrators' : ROLE_LABELS[role]}
                                </h2>
                                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                                    {group.map(user => (
                                        <UserCard
                                            key={user.id}
                                            user={user}
                                            isAdmin={isAdmin}
                                            isSelf={user.id === me?.id}
                                            liveEventId={liveEventId}
                                            present={attendance[user.id]}
                                            onRoleChange={handleRoleChange}
                                            onDelete={() => setConfirmDelete(user.id)}
                                            onAttendance={handleAttendance}
                                        />
                                    ))}
                                </div>
                            </div>
                        );
                    })
                ) : (
                    // Volunteer view — flat list, own team only
                    <div className="flex flex-col gap-3">
                        {users.map(user => (
                            <UserCard
                                key={user.id}
                                user={user}
                                isAdmin={false}
                                isSelf={user.id === me?.id}
                                liveEventId={null}
                                present={undefined}
                                onRoleChange={null}
                                onDelete={null}
                                onAttendance={null}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Delete confirmation modal */}
            {
                confirmDelete && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-6">
                        <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-panel">
                            <h3 className="mb-2 text-[18px] font-medium text-ink">Remove member?</h3>
                            <p className="mb-6 text-[14px] text-ink-secondary">
                                This will permanently remove this user from EpiskopOS. This cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setConfirmDelete(null)}
                                    className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleDelete(confirmDelete)}
                                    className="h-10 flex-1 rounded-lg bg-danger text-[14px] font-medium text-white"
                                >
                                    Remove
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </>);
}

function UserCard({
    user,
    isAdmin,
    isSelf,
    liveEventId,
    present,
    onRoleChange,
    onDelete,
    onAttendance,
}) {
    const initials = user.name
        .split(' ')
        .map(w => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

    return (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
            {/* Avatar */}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised text-[13px] font-medium text-ink-secondary">
                {initials}
            </div>

            {/* Name + role */}
            <div className="flex-1 min-w-0">
                <p className="truncate text-[14px] font-medium text-ink">
                    {user.name} {isSelf && <span className="font-normal text-ink-muted">(you)</span>}
                </p>
                {isAdmin ? (
                    <select
                        value={user.role}
                        onChange={e => onRoleChange(user.id, e.target.value)}
                        className="mt-1 rounded-lg border border-line-strong bg-raised px-2 py-1 text-[13px] text-ink"
                    >
                        <option value="admin">Admin</option>
                        <option value="sound">Sound</option>
                        <option value="lighting">Lighting</option>
                        <option value="media">Media</option>
                    </select>
                ) : (
                    <span
                        className={`mt-1 inline-block rounded-md px-2 py-1 text-[12px] font-medium ${ROLE_COLORS[user.role]}`}
                    >
                        {ROLE_LABELS[user.role]}
                    </span>
                )}
            </div>

            {/* Attendance toggle — admin + live event only */}
            {isAdmin && liveEventId && (
                <button
                    onClick={() => onAttendance(user.id, !present)}
                    className={`h-8 shrink-0 rounded-lg border px-3 text-[12px] font-medium transition-colors ${present
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line-strong bg-surface text-ink-secondary'
                        }`}
                >
                    {present ? 'Present' : 'Absent'}
                </button>
            )}

            {/* Delete — admin only, not self */}
            {isAdmin && !isSelf && (
                <button
                    onClick={onDelete}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                    aria-label="Remove user"
                >
                    <X size={16} strokeWidth={1.5} />
                </button>
            )}
        </div>
    );
}