import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, Pencil, MapPin, X } from "lucide-react";
import { getEvents, getServiceTemplates, createEvent, updateEvent, deleteEvent } from "../api";

const getWeekStart = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const getWeekDays = (start) => {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
};

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_LABELS_FULL = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABELS = ["high", "medium", "low"];

const priorityCardClass = (priority) => {
  switch (priority) {
    case "high": return "bg-stage-bg text-stage-ink";
    case "medium": return "bg-raised text-ink";
    case "low": return "border border-line bg-surface text-ink";
    default: return "bg-raised text-ink";
  }
};

const prioritySubTextClass = (priority) =>
  priority === "high" ? "text-stage-secondary" : "text-ink-secondary";

const toDateTimeLocal = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const EMPTY_FORM = {
  title: "", description: "", event_date: "",
  location: "", duration_hours: "", priority: "medium", template_id: "",
};

const PriorityPicker = ({ value, onChange }) => (
  <div className="flex flex-col gap-2">
    <label className="pl-1 text-[13px] font-medium text-ink-secondary">Priority</label>
    <div className="flex gap-2">
      {PRIORITY_LABELS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          className={`h-9 flex-1 rounded-lg border text-[13px] font-medium capitalize transition-colors ${
            value === p
              ? p === "high"
                ? "bg-accent text-white border-accent"
                : p === "medium"
                  ? "bg-raised text-ink border-line-strong"
                  : "bg-surface text-ink border-line-strong"
              : "bg-surface text-ink-muted border-line"
          }`}
        >
          {p}
        </button>
      ))}
    </div>
  </div>
);

const EventFormFields = ({ values, onChange, onPriorityChange }) => (
  <>
    <input
      name="title"
      value={values.title}
      onChange={onChange}
      placeholder="Event title"
      className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
    />
    <input
      name="location"
      value={values.location}
      onChange={onChange}
      placeholder="Location (optional)"
      className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
    />
    <input
      name="event_date"
      type="datetime-local"
      value={values.event_date}
      onChange={onChange}
      className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
    />
    <input
      name="duration_hours"
      type="number"
      value={values.duration_hours}
      onChange={onChange}
      placeholder="Duration in hours (optional)"
      className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
    />
    <textarea
      name="description"
      value={values.description}
      onChange={onChange}
      placeholder="Description (optional)"
      rows={3}
      className="resize-none rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20"
    />
    <PriorityPicker value={values.priority} onChange={onPriorityChange} />
  </>
);

const Events = () => {
  const navigate = useNavigate();
  const role = localStorage.getItem("role");
  const isAdmin = role === "admin";

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState(getWeekStart(new Date()));
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [serviceTemplates, setServiceTemplates] = useState([]);
  const [templateLoadError, setTemplateLoadError] = useState("");
  const [templatesLoading, setTemplatesLoading] = useState(false);

  const [editingEvent, setEditingEvent] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    const fetchTemplates = async () => {
      try {
        setTemplatesLoading(true);
        const templates = await getServiceTemplates();
        if (active) setServiceTemplates(templates);
      } catch (err) {
        if (active) setTemplateLoadError(err.message || "Failed to load service templates.");
      } finally {
        if (active) setTemplatesLoading(false);
      }
    };
    fetchTemplates();
    return () => { active = false; };
  }, [isAdmin]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(data);
    } catch (err) {
      console.error("fetchEvents error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const weekDays = getWeekDays(weekStart);

  const prevWeek = () => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() - 7);
    setWeekStart(d);
  };

  const nextWeek = () => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    setWeekStart(d);
  };

  const eventsByDate = events.reduce((acc, event) => {
    const dateKey = new Date(event.event_date).toDateString();
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(event);
    return acc;
  }, {});

  Object.keys(eventsByDate).forEach((dateKey) => {
    eventsByDate[dateKey].sort((a, b) => {
      const priorityDiff =
        (PRIORITY_ORDER[a.priority] ?? 1) - (PRIORITY_ORDER[b.priority] ?? 1);
      if (priorityDiff !== 0) return priorityDiff;
      return new Date(a.event_date) - new Date(b.event_date);
    });
  });

  const weekDatesWithEvents = weekDays
    .map((d) => d.toDateString())
    .filter((dateStr) => eventsByDate[dateStr]);

  // Selected day's events
  const selectedDateStr = selectedDate.toDateString();
  const selectedDayEvents = eventsByDate[selectedDateStr] || [];

  const handleFormChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleEditFormChange = (e) =>
    setEditForm({ ...editForm, [e.target.name]: e.target.value });

  const openEditModal = (e, event) => {
    e.stopPropagation();
    setEditingEvent(event);
    setEditForm({
      title: event.title,
      description: event.description,
      event_date: toDateTimeLocal(event.event_date),
      location: event.location,
      duration_hours: event.duration_hours,
      priority: event.priority,
    });
    setEditError("");
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.title || !form.event_date) {
      setFormError("Title and date are required.");
      return;
    }
    try {
      setFormLoading(true);
      await createEvent(form);
      setForm(EMPTY_FORM);
      setShowForm(false);
      fetchEvents();
    } catch (err) {
      setFormError(err.message || "Failed to create event.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdateEvent = async (e) => {
    e.preventDefault();
    setEditError("");
    if (!editForm.title || !editForm.event_date) {
      setEditError("Title and date are required.");
      return;
    }
    try {
      setEditLoading(true);
      await updateEvent(editingEvent.id, editForm);
      setEditingEvent(null);
      fetchEvents();
    } catch (err) {
      setEditError(err.message || "Failed to update event.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    try {
      setEditLoading(true);
      await deleteEvent(editingEvent.id);
      setEditingEvent(null);
      setConfirmDelete(false);
      fetchEvents();
    } catch (err) {
      setEditError(err.message || "Failed to delete event.");
    } finally {
      setEditLoading(false);
    }
  };

  const formatTime = (dateStr) =>
    new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const formatDateHeading = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
  };

  const isToday = (date) => date.toDateString() === new Date().toDateString();
  const isSelected = (date) => date.toDateString() === selectedDate.toDateString();
  const hasEvents = (date) => !!eventsByDate[date.toDateString()];

  const monthLabel = `${MONTH_NAMES[weekStart.getMonth()]} ${weekStart.getFullYear()}`;

  // Reusable event card used in both mobile and desktop panels
  const EventCard = ({ event }) => (
    <div className="relative">
      <button
        onClick={() => navigate(`/events/${event.id}`)}
        className={`w-full rounded-xl px-5 py-4 text-left transition-colors hover:brightness-[0.98] ${priorityCardClass(event.priority)}`}
      >
        <p className={`text-sm mb-1 ${prioritySubTextClass(event.priority)}`}>
          {formatTime(event.event_date)}
          {event.duration_hours ? ` · ${event.duration_hours} hr` : ""}
        </p>
        <h3 className="pr-8 text-[18px] font-medium leading-6">{event.title}</h3>
        {event.location && (
          <p className={`mt-2 flex items-center gap-2 text-[14px] ${prioritySubTextClass(event.priority)}`}>
            <MapPin size={16} strokeWidth={1.5} className="shrink-0" />
            {event.location}
          </p>
        )}
        {event.description && (
          <p className={`text-sm mt-1 ${prioritySubTextClass(event.priority)}`}>
            {event.description}
          </p>
        )}
      </button>
      {isAdmin && (
        <button
          onClick={(e) => openEditModal(e, event)}
          aria-label={`Edit ${event.title}`}
          className={`absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${
            event.priority === "high" ? "text-stage-secondary" : "text-ink-muted"
          }`}
        >
          <Pencil size={16} strokeWidth={1.5} />
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-full flex-col md:flex-row md:overflow-hidden">

      {/* ── Left panel — calendar ── */}
      <div className="bg-canvas md:w-[40%] md:flex-shrink-0 md:overflow-y-auto md:border-r md:border-line">
        <div className="px-6 py-4 md:px-8 md:py-6">

          {/* Month + navigation */}
          <div className="flex items-center justify-between mb-4 md:mb-6">
            <span className="text-[16px] font-medium text-ink">{monthLabel}</span>
            <div className="flex gap-2">
              <button onClick={prevWeek} aria-label="Previous week" className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-raised">
                <ChevronLeft size={16} strokeWidth={1.5} />
              </button>
              <button onClick={nextWeek} aria-label="Next week" className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-raised">
                <ChevronRight size={16} strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Day columns */}
          <div className="grid grid-cols-7 gap-1 md:gap-2">
            {weekDays.map((date, i) => (
              <button
                key={i}
                onClick={() => setSelectedDate(date)}
                className="flex flex-col items-center gap-1"
              >
                {/* Short label on mobile, fuller on desktop */}
                <span className="text-[12px] text-ink-muted">
                  <span className="md:hidden">{DAY_LABELS[i]}</span>
                  <span className="hidden md:inline">{DAY_LABELS_FULL[i]}</span>
                </span>
                <div className={`flex h-10 w-10 items-center justify-center rounded-full text-[14px] font-medium tabular-nums transition-colors ${
                  isSelected(date)
                    ? "bg-accent text-white"
                    : isToday(date)
                      ? "bg-raised text-ink"
                      : "text-ink-secondary"
                }`}>
                  {date.getDate()}
                </div>
                <div className={`w-1.5 h-1.5 rounded-full ${
                  hasEvents(date) ? "bg-accent" : "bg-transparent"
                }`} />
              </button>
            ))}
          </div>

          {/* Desktop: week summary below calendar */}
          <div className="hidden md:block mt-8">
            <div className="border-t border-line pt-6">
              <h3 className="mb-4 text-[14px] font-medium text-ink-secondary">
                This week
              </h3>
              {weekDatesWithEvents.length === 0 ? (
                <p className="text-[14px] text-ink-muted">No events this week</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {weekDatesWithEvents.map((dateStr) => (
                    <button
                      key={dateStr}
                      onClick={() => setSelectedDate(new Date(dateStr))}
                      className={`w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                        dateStr === selectedDateStr
                          ? "border-accent/30 bg-accent-soft"
                          : "border-line bg-surface hover:bg-raised"
                      }`}
                    >
                      <p className={`mb-1 text-[12px] font-medium ${
                        dateStr === selectedDateStr ? "text-accent" : "text-ink-muted"
                      }`}>
                        {new Date(dateStr).toLocaleDateString([], {
                          weekday: "short", day: "numeric", month: "short",
                        })}
                      </p>
                      <p className="text-[14px] font-medium text-ink">
                        {eventsByDate[dateStr].length} event{eventsByDate[dateStr].length !== 1 ? "s" : ""}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Desktop: Add Event button in left panel */}
          {isAdmin && (
            <div className="hidden md:block mt-6">
              <button
                onClick={() => setShowForm(true)}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <Plus size={18} />
                Add event
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Right panel — events for selected day ── */}
      <div className="bg-surface md:w-[60%] md:overflow-y-auto">
        <div className="px-6 pb-32 md:px-8 md:pb-12 md:pt-6">

          {/* Selected day heading */}
          <h2 className="text-ink-black font-semibold text-base md:text-xl mb-3 md:mb-5 pt-4 md:pt-0">
            {formatDateHeading(selectedDateStr)}
          </h2>

          {loading ? (
            <p className="text-[14px] text-ink-muted">Loading events</p>
          ) : selectedDayEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-[14px] text-ink-muted">No events on this day</p>
              <p className="mt-1 text-[13px] text-ink-secondary">
                Select another day or add a new event.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 md:gap-4">
              {selectedDayEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile: Add Event button */}
      {isAdmin && (
        <div className="md:hidden fixed bottom-20 left-0 right-0 px-6">
          <button
            onClick={() => setShowForm(true)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-medium text-white transition-colors hover:bg-accent-hover"
          >
            <Plus size={20} />
            Add event
          </button>
        </div>
      )}

      {/* Create Event Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end md:items-center md:justify-center">
          <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-2xl bg-surface px-6 py-8 md:max-w-lg md:rounded-2xl">
            <h2 className="mb-6 text-[20px] font-medium text-ink">New event</h2>
            <form onSubmit={handleCreateEvent} className="flex flex-col gap-4" noValidate>
              <EventFormFields
                values={form}
                onChange={handleFormChange}
                onPriorityChange={(p) => setForm((prev) => ({ ...prev, priority: p }))}
              />
              <div className="flex flex-col gap-2">
                <label htmlFor="event-template" className="pl-1 text-[13px] font-medium text-ink-secondary">
                  Start with a service template
                </label>
                <select
                  id="event-template"
                  name="template_id"
                  value={form.template_id}
                  onChange={handleFormChange}
                  disabled={templatesLoading}
                  className="rounded-lg border border-line-strong bg-surface px-4 py-3 text-[14px] text-ink focus-visible:ring-2 focus-visible:ring-accent/20 disabled:opacity-60"
                >
                  <option value="">Blank run sheet</option>
                  {serviceTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name} ({template.segment_count} segments)
                    </option>
                  ))}
                </select>
                {templateLoadError && <p className="text-[13px] text-danger">{templateLoadError}</p>}
              </div>
              {formError && <p className="text-[14px] text-danger">{formError}</p>}
              <div className="flex gap-3 mt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="h-10 flex-1 rounded-lg bg-accent text-[14px] font-medium text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {formLoading ? "Creating..." : "Create Event"}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setFormError(""); }}
                  className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink hover:bg-raised"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Event Modal */}
      {editingEvent && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end md:items-center md:justify-center">
          <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-2xl bg-surface px-6 py-8 md:max-w-lg md:rounded-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-[20px] font-medium text-ink">Edit event</h2>
              <button type="button" onClick={() => { setEditingEvent(null); setEditError(""); }} aria-label="Close dialog" className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-raised"><X size={16} strokeWidth={1.5} /></button>
            </div>
            <form onSubmit={handleUpdateEvent} className="flex flex-col gap-4" noValidate>
              <EventFormFields
                values={editForm}
                onChange={handleEditFormChange}
                onPriorityChange={(p) => setEditForm((prev) => ({ ...prev, priority: p }))}
              />
              {editError && <p className="text-[14px] text-danger">{editError}</p>}
              <div className="flex gap-3 mt-2">
                <button
                  type="submit"
                  disabled={editLoading}
                  className="h-10 flex-1 rounded-lg bg-accent text-[14px] font-medium text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {editLoading ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => { setEditingEvent(null); setEditError(""); }}
                  className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink hover:bg-raised"
                >
                  Cancel
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={editLoading}
                className="flex h-10 w-full items-center justify-center rounded-lg border border-danger-line text-[14px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-60"
              >
                Delete Event
              </button>
            </form>
          </div>
        </div>
      )}
      {confirmDelete && editingEvent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 px-6">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-event-title" className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-panel">
            <h2 id="delete-event-title" className="mb-2 text-[18px] font-medium text-ink">Delete event?</h2>
            <p className="mb-6 text-[14px] text-ink-secondary">“{editingEvent.title}” and its run sheet will be removed</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="h-10 flex-1 rounded-lg border border-line-strong text-[14px] font-medium text-ink">Cancel</button>
              <button type="button" onClick={handleDeleteEvent} disabled={editLoading} className="h-10 flex-1 rounded-lg bg-danger text-[14px] font-medium text-white disabled:opacity-50">{editLoading ? "Deleting..." : "Delete event"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Events;