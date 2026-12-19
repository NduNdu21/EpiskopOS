import { useState } from "react";
import { Film, Radio, MessageSquare, X } from "lucide-react";

const STEPS = [
  {
    icon: Film,
    title: "Events",
    description:
      "Plan services with an ordered run sheet, timed segments, and assigned teams.",
  },
  {
    icon: Radio,
    title: "Live service",
    description:
      "Run the service in real time. Advance segments, watch the countdown, and keep every team in sync.",
  },
  {
    icon: MessageSquare,
    title: "Messages",
    description:
      "Send broadcasts to the whole venue or direct updates to a specific team.",
  },
];

export default function WelcomeTour({ onDismiss }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  const handleDismiss = () => {
    localStorage.setItem("episkopos_tour_seen", "1");
    onDismiss();
  };

  return (
    <div className="fixed inset-0 bg-ink/40 z-50 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-tour-title"
        className="bg-surface border border-line rounded-2xl w-full max-w-sm shadow-panel overflow-hidden animate-fade-rise"
      >
        <div className="flex justify-between items-center px-6 pt-5 pb-1">
          <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1 rounded-full transition-[width,background-color] duration-200 ease-ui ${
                  i === step ? "w-6 bg-accent" : "w-2 bg-line-strong"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-raised transition-colors duration-150 ease-ui"
            aria-label="Skip tour"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="px-6 py-6">
          <div className="w-10 h-10 rounded-lg bg-accent-soft flex items-center justify-center mb-4">
            <Icon size={18} className="text-accent" strokeWidth={1.5} />
          </div>
          <h2 id="welcome-tour-title" className="text-[18px] font-medium text-ink mb-2">
            {current.title}
          </h2>
          <p className="text-[14px] text-ink-secondary leading-relaxed">
            {current.description}
          </p>
        </div>

        <div className="px-6 pb-6 flex gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="flex-1 h-10 rounded-lg border border-line-strong bg-surface text-ink text-[14px] font-medium hover:bg-raised active:scale-[0.98] transition-[background-color,transform] duration-150 ease-ui"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={isLast ? handleDismiss : () => setStep((s) => s + 1)}
            className="flex-1 h-10 rounded-lg bg-accent text-white text-[14px] font-medium hover:bg-accent-hover active:scale-[0.98] transition-[background-color,transform] duration-150 ease-ui"
          >
            {isLast ? "Get started" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}