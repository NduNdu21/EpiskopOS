import { useState } from "react";
import { setUsername as setUsernameRequest } from "../api";
import { useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";

const usernameRegex = /^[a-zA-Z0-9._-]{3,50}$/;

const SetUsername = () => {
  const [username, setUsername] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setUsername(e.target.value);
    if (fieldError) setFieldError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    if (!usernameRegex.test(username)) {
      setFieldError("3-50 characters: letters, numbers, dots, dashes, underscores only.");
      return;
    }

    try {
      setLoading(true);
      await setUsernameRequest(username);
      navigate("/");
    } catch (err) {
      setServerError(err?.message || "Could not set username. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 rounded-xl border border-line bg-surface p-6" noValidate>
          <h1 className="text-[24px] font-medium text-ink">Choose a username</h1>
          <p className="mb-2 text-[14px] leading-relaxed text-ink-secondary">
            We're moving to username-based sign in. Pick a username to continue —
            you'll use it alongside your organization's invite code next time you log in.
          </p>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              value={username}
              placeholder="Username"
              onChange={handleChange}
              autoComplete="username"
              autoFocus
              className={`w-full rounded-lg border bg-raised px-4 py-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20 ${
                fieldError ? "border-danger" : "border-line-strong"
              }`}
            />
            {fieldError && <p className="mt-1 pl-1 text-[12px] text-danger">{fieldError}</p>}
          </div>

          {serverError && (
            <p className="rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-[14px] text-danger">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="h-11 rounded-lg bg-accent px-5 text-[14px] font-medium text-white transition-colors duration-150 ease-ui hover:bg-accent-hover active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? "Saving..." : "Continue"}
          </button>
        </form>
    </AuthShell>
  );
};

export default SetUsername;