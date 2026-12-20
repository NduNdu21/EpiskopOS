import { useState, useCallback, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Plus, GripVertical, Clock, X, Copy } from "lucide-react";
import { getEvents, getSegments, createSegment, createServiceTemplate, updateSegment, deleteSegment, goLive } from "../api";
import { DndContext, closestCenter, PointerSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const TEAMS = ["admin", "lighting", "sound", "media"];

// Static class names keep each segment type's dot and background in Tailwind's scanned output.
const TYPE_META = {
    praise_worship: {
        label: "Praise & Worship",
        dot: "bg-[#2D6A4F]",
        background: "bg-[#2D6A4F]",
    },
    preaching: {
        label: "Preaching",
        dot: "bg-[#124559]",
        background: "bg-[#124559]",
    },
    prayer: {
        label: "Prayer",
        dot: "bg-[#6D597A]",
        background: "bg-[#6D597A]",
    },
    ministration: {
        label: "Ministration",
        dot: "bg-[#98503D]",
        background: "bg-[#98503D]",
    },
    offering: {
        label: "Offering",
        dot: "bg-[#80602D]",
        background: "bg-[#80602D]",
    },
    announcements: {
        label: "Announcements",
        dot: "bg-[#496D8B]",
        background: "bg-[#496D8B]",
    },
    first_timers: {
        label: "First timers",
        dot: "bg-[#8A6687]",
        background: "bg-[#8A6687]",
    },
    grace: {
        label: "Grace",
        dot: "bg-[#66785B]",
        background: "bg-[#66785B]",
    },
    setup: {
        label: "Setup",
        dot: "bg-[#64748B]",
        background: "bg-[#64748B]",
    },
};

const SEGMENT_TYPES = Object.keys(TYPE_META);

const formatTimelineTime = (eventDate, offsetMinutes) =>
    new Date(new Date(eventDate).getTime() + offsetMinutes * 60_000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });

const TypeSelector = ({ selected, onChange }) => (
    <div className="flex flex-col gap-2">
        <label className="pl-1 text-[13px] font-medium text-ink-secondary">Type</label>
        <div className="flex flex-wrap gap-2">
            {SEGMENT_TYPES.map((type) => {
                const isSelected = selected === type;
                const meta = TYPE_META[type];
                return (
                    <button
                        key={type}
                        type="button"
                        onClick={() => onChange(isSelected ? "" : type)}
                        className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors ${isSelected
                            ? "border-accent/30 bg-accent-soft text-ink"
                            : "border-line bg-surface text-ink-secondary hover:bg-raised"
                            }`}
                    >
                        <span className={`w-2 h-2 rounded-full ring-1 ring-black/10 ${meta.dot}`} />
                        {meta.label}
                    </button>
                );
            })}
        </div>
    </div>
);

const TeamSelector = ({ selected, onChange }) => (
    <div className="flex flex-col gap-2">
        <label className="pl-1 text-[13px] font-medium text-ink-secondary">Teams</label>
        <div className="flex flex-wrap gap-2">
            {TEAMS.map((team) => {
                const isSelected = selected.includes(team);
                return (
                    <button
                        key={team}
                        type="button"
                        onClick={() =>
                            onChange(
                                isSelected
                                    ? selected.filter((t) => t !== team)
                                    : [...selected, team]
                            )
                        }
                        className={`h-9 rounded-lg border px-3 text-[13px] font-medium capitalize transition-colors ${isSelected
                            ? "bg-accent text-white border-accent"
                            : "bg-surface text-ink-secondary border-line hover:bg-raised"
                            }`}
                    >
                        {team}
                    </button>
                );
            })}
        </div>
    </div>
);

const SortableSegmentCard = ({ seg, isAdmin, onTap, startAt, endAt }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: seg.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    const typeMeta = TYPE_META[seg.type];

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`flex items-start gap-3 rounded-xl border px-4 py-4 ${typeMeta
                ? `${typeMeta.background} border-white/15 text-white`
                : "border-line bg-surface text-ink"
                }`}
        >
            {/* Drag handle — only visible to admins */}
            {isAdmin && (
                <button
                    aria-label={`Reorder ${seg.title}`}
                    className={`mt-0.5 shrink-0 touch-none ${typeMeta ? "text-white/70 hover:text-white" : "text-ink-muted hover:text-ink"}`}
                    {...attributes}
                    {...listeners}
                >
                    <GripVertical size={18} />
                </button>
            )}

            {/* Card content — tappable to edit */}
            <div
                className="flex-1 cursor-pointer"
                onClick={() => onTap(seg)}
            >
                <div className={`mb-2 flex items-center gap-2 font-mono text-[12px] tabular-nums ${typeMeta ? "text-white/80" : "text-ink-muted"}`}>
                    <Clock size={14} strokeWidth={1.5} />
                    <span>{startAt}–{endAt}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                    <h4 className="text-[15px] font-medium">{seg.title}</h4>
                    <span className={`shrink-0 font-mono text-[13px] tabular-nums ${typeMeta ? "text-white/90" : "text-ink-secondary"}`}>
                        {seg.duration_minutes} min
                    </span>
                </div>

                {typeMeta && (
                    <span
                        className="mt-2 inline-flex items-center gap-2 rounded-md bg-white/15 px-2 py-1 text-[12px] font-medium text-white"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
                        {typeMeta.label}
                    </span>
                )}

                {seg.teams?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                        {seg.teams.map((team) => (
                            <span
                                key={team}
                                className={`rounded-md px-2 py-1 text-[12px] font-medium capitalize ${typeMeta ? "bg-white/15 text-white" : "bg-accent-soft text-accent"}`}
                            >
                                {team}
                            </span>
                        ))}
                    </div>
                )}

                {seg.notes && (
                    <p className={`mt-2 text-[14px] leading-5 ${typeMeta ? "text-white/90" : "text-ink-secondary"}`}>{seg.notes}</p>
                )}
            </div>
        </div>
    );
};

const EMPTY_SEGMENT_FORM = {
    title: "", duration_minutes: "", teams: [], notes: "", order_index: "", type: ""
};

const SegmentFormFields = ({ values, onChangeField, onTeamsChange, onTypeChange }) => (
    <>
        <input
            name="title"
            value={values.title}
            onChange={onChangeField}
            placeholder="Segment title"
            className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
        />
        <div className="flex flex-col gap-1">
            <input
                name="duration_minutes"
                type="number"
                value={values.duration_minutes}
                onChange={onChangeField}
                placeholder="Duration in minutes"
                className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
            />
            {values.duration_minutes !== "" && (
                Number(values.duration_minutes) < 2 ? (
                    <p className="text-amber-500 text-xs pl-1">That seems very short — are you sure?</p>
                ) : Number(values.duration_minutes) > 120 ? (
                    <p className="text-amber-500 text-xs pl-1">That seems very long — are you sure?</p>
                ) : null
            )}
        </div>
        <TypeSelector
            selected={values.type}
            onChange={onTypeChange}
        />
        <TeamSelector
            selected={values.teams}
            onChange={onTeamsChange}
        />
        <input
            name="notes"
            value={values.notes}
            onChange={onChangeField}
            placeholder="Notes (optional)"
            className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
        />
    </>
);

const EventSegment = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const role = localStorage.getItem("role");
    const isAdmin = role === "admin";

    const [event, setEvent] = useState(null);
    const [segments, setSegments] = useState([]);
    const [loading, setLoading] = useState(true);

    // Create form
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(EMPTY_SEGMENT_FORM);
    const [formLoading, setFormLoading] = useState(false);
    const [formError, setFormError] = useState("");

    const [showTemplateForm, setShowTemplateForm] = useState(false);
    const [templateName, setTemplateName] = useState("");
    const [templateLoading, setTemplateLoading] = useState(false);
    const [templateError, setTemplateError] = useState("");
    const [templateNotice, setTemplateNotice] = useState("");

    // Edit form
    const [editingSegment, setEditingSegment] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [editForm, setEditForm] = useState(EMPTY_SEGMENT_FORM);
    const [editLoading, setEditLoading] = useState(false);
    const [editError, setEditError] = useState("");

    // Live functions
    const [isLive, setIsLive] = useState(false);
    const [goLiveLoading, setGoLiveLoading] = useState(false);
    const [goLiveError, setGoLiveError] = useState("");

    const handleGoLive = async () => {
        if (goLiveLoading) return;
        setGoLiveLoading(true);
        setGoLiveError("");
        try {
            await goLive(id);
            setIsLive(true);
        } catch (err) {
            setGoLiveError(err.message || "Failed to go live.");
        } finally {
            setGoLiveLoading(false);
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(TouchSensor, {
            activationConstraint: { delay: 200, tolerance: 5 },
        })
    );

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [allEvents, segs] = await Promise.all([
                getEvents(),
                getSegments(id),
            ]);
            const found = allEvents.find((e) => e.id === id);
            setEvent(found || null);
            setIsLive(found?.is_live || false);

            // Normalise teams field from PostgreSQL array string to JS array
            const normalised = segs.map((seg) => ({
                ...seg,
                teams: Array.isArray(seg.teams)
                    ? seg.teams
                    : seg.teams
                        ? seg.teams.replace(/[{}]/g, "").split(",").filter(Boolean)
                        : [],
            }));
            setSegments(normalised);
        } catch (err) {
            console.error("fetchData error:", err.message);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleDragEnd = async (dragEvent) => {
        const { active, over } = dragEvent;
        if (!over || active.id === over.id) return;

        const oldIndex = segments.findIndex((s) => s.id === active.id);
        const newIndex = segments.findIndex((s) => s.id === over.id);
        const reordered = arrayMove(segments, oldIndex, newIndex);

        // Optimistic update
        setSegments(reordered);

        // Persist new order_index values for each segment
        try {
            await Promise.all(
                reordered.map((seg, index) =>
                    updateSegment(id, seg.id, { ...seg, order_index: index })
                )
            );
        } catch (err) {
            console.error("reorder error:", err.message);
            fetchData(); // revert on failure
        }
    };

    const handleFormChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleEditFormChange = (e) => {
        setEditForm({ ...editForm, [e.target.name]: e.target.value });
    };

    const openEditModal = (seg) => {
        if (!isAdmin) return;
        setEditingSegment(seg);
        setEditForm({
            title: seg.title || "",
            duration_minutes: seg.duration_minutes || "",
            teams: seg.teams || [],
            notes: seg.notes || "",
            order_index: seg.order_index ?? "",
            type: seg.type || "",
        });
        setEditError("");
    };

    const handleUpdateSegment = async (e) => {
        e.preventDefault();
        setEditError("");
        if (!editForm.title || !editForm.duration_minutes) {
            setEditError("Title and duration are required.");
            return;
        }
        try {
            setEditLoading(true);
            await updateSegment(id, editingSegment.id, editForm);
            setEditingSegment(null);
            fetchData();
        } catch (err) {
            if (!navigator.onLine || err.message === "Failed to fetch") {
                setEditError("Network error — check your connection and try again.");
            } else {
                setEditError(err.message || "Failed to save changes. Please try again.");
            }
        } finally {
            setEditLoading(false);
        }
    };

    const handleDeleteSegment = async () => {
        try {
            setEditLoading(true);
            await deleteSegment(id, editingSegment.id);
            setEditingSegment(null);
            setConfirmDelete(false);
            fetchData();
        } catch (err) {
            if (!navigator.onLine || err.message === "Failed to fetch") {
                setEditError("Network error — check your connection and try again.");
            } else {
                setEditError(err.message || "Failed to delete segment. Please try again.");
            }
        } finally {
            setEditLoading(false);
        }
    };

    const handleCreateSegment = async (e) => {
        e.preventDefault();
        setFormError("");
        if (!form.title || !form.duration_minutes) {
            setFormError("Title and duration are required.");
            return;
        }
        try {
            setFormLoading(true);
            await createSegment(id, {
                ...form,
                order_index: form.order_index || segments.length,
            });
            setForm(EMPTY_SEGMENT_FORM);
            setShowForm(false);
            fetchData();
        } catch (err) {
            if (!navigator.onLine || err.message === "Failed to fetch") {
                setFormError("Network error — check your connection and try again.");
            } else {
                setFormError(err.message || "Failed to add segment. Please try again.");
            }
        } finally {
            setFormLoading(false);
        }
    };

    const handleCreateTemplate = async (e) => {
        e.preventDefault();
        setTemplateError("");
        const name = templateName.trim();
        if (!name) {
            setTemplateError("Enter a template name.");
            return;
        }

        try {
            setTemplateLoading(true);
            const template = await createServiceTemplate(id, { name });
            setTemplateName("");
            setShowTemplateForm(false);
            setTemplateNotice(`Saved "${template.name}" for future events.`);
        } catch (err) {
            setTemplateError(err.message || "Failed to save service template.");
        } finally {
            setTemplateLoading(false);
        }
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString([], {
            weekday: "short", day: "numeric", month: "short",
        });
    };

    const formatTime = (dateStr) => {
        return new Date(dateStr).toLocaleTimeString([], {
            hour: "2-digit", minute: "2-digit",
        });
    };

    let elapsedMinutes = 0;
    const timelineSegments = segments.map((seg) => {
        const startAt = formatTimelineTime(event?.event_date, elapsedMinutes);
        elapsedMinutes += Number(seg.duration_minutes) || 0;
        return {
            ...seg,
            startAt,
            endAt: formatTimelineTime(event?.event_date, elapsedMinutes),
        };
    });

    if (loading) {
        return (
            <div className="flex min-h-full items-center justify-center bg-canvas text-[14px] text-ink-secondary">
                Loading
            </div>
        );
    }

    if (!event) {
        return (
            <div className="flex min-h-full items-center justify-center bg-canvas text-[14px] text-ink-secondary">
                Event not found
            </div>
        );
    }

    return (
        <div className="min-h-full bg-canvas">
            <header className="mx-auto flex w-full max-w-[1440px] items-center gap-3 px-4 py-5 md:px-8">
                <button onClick={() => navigate("/events")} aria-label="Back to events" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-raised">
                    <ChevronLeft size={18} strokeWidth={1.5} />
                </button>
                <h1 className="truncate text-[20px] font-medium text-ink">{event.title}</h1>
            </header>

            <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 pb-24 md:px-8 lg:grid-cols-[320px_minmax(0,1fr)]">
                <aside className="space-y-4">
                    <div className="rounded-xl border border-stage-line bg-stage-bg p-5 text-stage-ink">
                        <p className="mb-2 text-[13px] text-stage-secondary">Service overview</p>
                        <h2 className="text-[20px] font-medium leading-7">{event.title}</h2>
                        <p className="mt-3 text-[13px] text-stage-secondary">
                            {formatDate(event.event_date)} · {formatTime(event.event_date)}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[12px] tabular-nums text-stage-secondary">
                            <span className="rounded-md bg-stage-raised px-2 py-1">{segments.length} segments</span>
                            <span className="rounded-md bg-stage-raised px-2 py-1">{elapsedMinutes} min planned</span>
                        </div>
                        {isAdmin && (
                            <div className="mt-5 border-t border-stage-line pt-4">
                                {isLive ? (
                                    <span className="flex items-center gap-2 text-[14px] font-medium text-stage-ink">
                                        <span className="h-2 w-2 rounded-full bg-live" />
                                        Service is live
                                    </span>
                                ) : (
                                    <button
                                        onClick={handleGoLive}
                                        disabled={goLiveLoading || segments.length === 0}
                                        className="h-10 rounded-lg bg-stage-ink px-4 text-[14px] font-medium text-stage-bg transition-colors hover:bg-white disabled:opacity-40"
                                    >
                                        {goLiveLoading ? "Going live…" : "Go live"}
                                    </button>
                                )}
                                {goLiveError && <p className="mt-2 text-[13px] text-stage-danger">{goLiveError}</p>}
                            </div>
                        )}
                    </div>
                    <div className="rounded-xl border border-line bg-surface p-4">
                        <p className="text-[13px] font-medium text-ink-secondary">Planned runtime</p>
                        <p className="mt-2 font-mono text-[28px] tabular-nums text-ink">{elapsedMinutes}<span className="ml-1 text-[14px] text-ink-muted">min</span></p>
                        {segments.length > 0 && (
                            <p className="mt-2 font-mono text-[12px] tabular-nums text-ink-muted">
                                {formatTime(event.event_date)}–{formatTimelineTime(event.event_date, elapsedMinutes)}
                            </p>
                        )}
                    </div>
                </aside>

                <section className="min-w-0">
                    <div className="mb-4 flex items-center justify-between gap-4">
                        <h2 className="text-[18px] font-medium text-ink">Order of service</h2>
                        {isAdmin && (
                            <div className="flex shrink-0 gap-2">
                                <button
                                    type="button"
                                    aria-label="Save as template"
                                    title="Save as template"
                                    onClick={() => { setTemplateError(""); setShowTemplateForm(true); }}
                                    disabled={segments.length === 0}
                                    className="flex h-9 items-center gap-2 rounded-lg border border-line-strong px-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-raised disabled:opacity-40 sm:px-3"
                                >
                                    <Copy size={16} strokeWidth={1.5} />
                                    <span className="hidden sm:inline">Save as template</span>
                                    <span className="sm:hidden">Save</span>
                                </button>
                                <button onClick={() => setShowForm(true)} className="flex h-9 shrink-0 items-center gap-2 rounded-lg bg-accent px-3 text-[13px] font-medium text-white transition-colors hover:bg-accent-hover">
                                    <Plus size={16} strokeWidth={1.5} />
                                    Add segment
                                </button>
                            </div>
                        )}
                    </div>
                    {templateNotice && (
                        <p role="status" className="mb-3 text-[13px] text-ink-secondary">{templateNotice}</p>
                    )}
                    {timelineSegments.length === 0 ? (
                        <p className="rounded-xl border border-line bg-surface p-5 text-[14px] text-ink-muted">No segments added yet</p>
                    ) : (
                        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                            <SortableContext items={timelineSegments.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                                <div className="flex flex-col gap-3">
                                    {timelineSegments.map((seg) => (
                                        <SortableSegmentCard
                                            key={seg.id}
                                            seg={seg}
                                            isAdmin={isAdmin}
                                            onTap={openEditModal}
                                            startAt={seg.startAt}
                                            endAt={seg.endAt}
                                        />
                                    ))}
                                </div>
                            </SortableContext>
                        </DndContext>
                    )}
                </section>
            </div>

            {showForm && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center md:p-4">
                    <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-surface px-6 py-8 md:max-w-lg md:rounded-2xl">
                        <h2 className="mb-6 text-[20px] font-medium text-ink">New segment</h2>
                        <form onSubmit={handleCreateSegment} className="flex flex-col gap-4" noValidate>
                            <SegmentFormFields
                                values={form}
                                onChangeField={handleFormChange}
                                onTeamsChange={(teams) => setForm((prev) => ({ ...prev, teams }))}
                                onTypeChange={(type) => setForm((prev) => ({ ...prev, type }))}
                            />
                            {formError && <p className="text-[14px] text-danger">{formError}</p>}
                            <div className="mt-2 flex gap-2">
                                <button type="submit" disabled={formLoading} className="h-10 flex-1 rounded-lg bg-accent text-[14px] font-medium text-white disabled:opacity-50">
                                    {formLoading ? "Adding..." : "Add segment"}
                                </button>
                                <button type="button" onClick={() => { setShowForm(false); setFormError(""); }} className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showTemplateForm && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center md:p-4">
                    <div role="dialog" aria-modal="true" aria-labelledby="save-template-title" className="w-full rounded-t-2xl bg-surface px-6 py-8 md:max-w-lg md:rounded-2xl">
                        <h2 id="save-template-title" className="mb-2 text-[20px] font-medium text-ink">Save service as template</h2>
                        <p className="mb-6 text-[14px] text-ink-secondary">The current run sheet will be copied for future events.</p>
                        <form onSubmit={handleCreateTemplate} className="flex flex-col gap-4" noValidate>
                            <input
                                autoFocus
                                maxLength={255}
                                value={templateName}
                                onChange={(e) => setTemplateName(e.target.value)}
                                placeholder="Template name"
                                aria-label="Template name"
                                className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
                            />
                            {templateError && <p className="text-[14px] text-danger">{templateError}</p>}
                            <div className="flex gap-2">
                                <button type="submit" disabled={templateLoading} className="h-10 flex-1 rounded-lg bg-accent text-[14px] font-medium text-white disabled:opacity-50">
                                    {templateLoading ? "Saving..." : "Save template"}
                                </button>
                                <button type="button" onClick={() => { setShowTemplateForm(false); setTemplateError(""); }} className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {editingSegment && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center md:p-4">
                    <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-surface px-6 py-8 md:max-w-lg md:rounded-2xl">
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-[20px] font-medium text-ink">Edit segment</h2>
                            <button type="button" onClick={() => { setEditingSegment(null); setEditError(""); }} aria-label="Close dialog" className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-raised">
                                <X size={16} strokeWidth={1.5} />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateSegment} className="flex flex-col gap-4" noValidate>
                            <SegmentFormFields
                                values={editForm}
                                onChangeField={handleEditFormChange}
                                onTeamsChange={(teams) => setEditForm((prev) => ({ ...prev, teams }))}
                                onTypeChange={(type) => setEditForm((prev) => ({ ...prev, type }))}
                            />
                            {editError && <p className="text-[14px] text-danger">{editError}</p>}
                            <div className="mt-2 flex gap-2">
                                <button type="submit" disabled={editLoading} className="h-10 flex-1 rounded-lg bg-accent text-[14px] font-medium text-white disabled:opacity-50">
                                    {editLoading ? "Saving..." : "Save changes"}
                                </button>
                                <button type="button" onClick={() => { setEditingSegment(null); setEditError(""); }} className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink">
                                    Cancel
                                </button>
                            </div>
                            <button type="button" onClick={() => setConfirmDelete(true)} disabled={editLoading} className="h-10 w-full rounded-lg border border-danger-line text-[14px] font-medium text-danger hover:bg-danger-soft disabled:opacity-50">
                                Delete segment
                            </button>
                        </form>
                    </div>
                </div>
            )}
            {confirmDelete && editingSegment && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 px-6">
                    <div role="dialog" aria-modal="true" aria-labelledby="delete-segment-title" className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-panel">
                        <h2 id="delete-segment-title" className="mb-2 text-[18px] font-medium text-ink">Delete segment?</h2>
                        <p className="mb-6 text-[14px] text-ink-secondary">{editingSegment.title} will be removed from the run sheet</p>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => setConfirmDelete(false)} className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink">Cancel</button>
                            <button type="button" onClick={handleDeleteSegment} disabled={editLoading} className="h-10 flex-1 rounded-lg bg-danger text-[14px] font-medium text-white disabled:opacity-50">{editLoading ? "Deleting..." : "Delete segment"}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EventSegment;