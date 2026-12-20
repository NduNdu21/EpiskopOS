import { Link } from "react-router-dom";

const AuthShell = ({ children }) => (
  <main className="min-h-dvh bg-canvas text-ink lg:grid lg:grid-cols-[minmax(0,1fr)_480px]">
    <aside className="relative flex min-h-56 flex-col justify-between overflow-hidden bg-stage-bg px-6 py-6 text-stage-ink md:px-12 md:py-10 lg:min-h-dvh lg:px-16 lg:py-12">
      <Link to="/" className="text-[18px] font-medium tracking-[-0.01em]">
        EpiskopOS
      </Link>
      <div className="hidden max-w-xl lg:block">
        <p className="text-[14px] text-stage-secondary">
          Service planning and team coordination for churches and small venues
        </p>
        <div className="mt-8 rounded-xl border border-stage-line bg-stage-surface p-5">
          <div className="flex items-center justify-between border-b border-stage-line pb-4">
            <span className="text-[13px] text-stage-secondary">Order of service</span>
            <span className="font-mono text-[12px] tabular-nums text-stage-muted">01 / 04</span>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-[#8FB5A1]" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium">Welcome</p>
              <p className="mt-1 text-[12px] text-stage-secondary">Sound · Media</p>
            </div>
            <span className="font-mono text-[13px] tabular-nums text-stage-secondary">04:00</span>
          </div>
          <div className="mt-4 flex items-center gap-3 border-t border-stage-line pt-4">
            <span className="h-2 w-2 rounded-full bg-stage-muted" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] text-stage-secondary">Opening prayer</p>
              <p className="mt-1 text-[12px] text-stage-muted">Next cue</p>
            </div>
            <span className="font-mono text-[13px] tabular-nums text-stage-muted">03:00</span>
          </div>
        </div>
      </div>
      <span className="hidden text-[12px] text-stage-muted lg:block">
        Plan the service. Keep the team in sync.
      </span>
    </aside>
    <section className="flex min-h-[calc(100dvh-14rem)] items-start justify-center px-6 py-10 md:px-12 lg:min-h-dvh lg:items-center lg:px-12">
      <div className="w-full max-w-sm">{children}</div>
    </section>
  </main>
);

export default AuthShell;
