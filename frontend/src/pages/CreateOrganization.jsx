import { useState } from "react";
import { registerOrganization } from "../api";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Copy, Check } from "lucide-react";
import AuthShell from "../components/AuthShell";

const usernameRegex = /^[a-zA-Z0-9._-]{3,50}$/;
const inviteCodeRegex = /^[a-zA-Z0-9]{4,20}$/;

const validate = (form) => {
  const errors = {};

  if (!form.orgName.trim()) {
    errors.orgName = "Organization name is required.";
  }

  const nameParts = form.name.trim().split(/\s+/);
  if (!form.name.trim()) {
    errors.name = "Full name is required.";
  } else if (nameParts.length < 2) {
    errors.name = "Please enter your first and last name.";
  }

  if (!form.username.trim()) {
    errors.username = "Username is required.";
  } else if (!usernameRegex.test(form.username)) {
    errors.username = "3-50 characters: letters, numbers, dots, dashes, underscores only.";
  }

  if (!form.inviteCode.trim()) {
    errors.inviteCode = "Invite code is required.";
  } else if (!inviteCodeRegex.test(form.inviteCode.trim())) {
    errors.inviteCode = "4-20 characters: letters and numbers only.";
  }

  if (!form.password) {
    errors.password = "Password is required.";
  } else if (form.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
};

const FieldError = ({ message }) =>
  message ? <p className="mt-1 pl-1 text-[12px] text-danger">{message}</p> : null;

const CreateOrganization = () => {
  const [form, setForm] = useState({
    orgName: "",
    name: "",
    username: "",
    inviteCode: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [result, setResult] = useState(null); // { inviteCode }
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    const errors = validate(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    try {
      setLoading(true);
      const { confirmPassword: _confirmPassword, ...payload } = form;
      const data = await registerOrganization(payload);
      localStorage.setItem("role", "admin");
      setResult({ inviteCode: data.inviteCode });
    } catch (err) {
      setServerError(err?.message || "Could not create organization. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.inviteCode) return;
    await navigator.clipboard.writeText(result.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const inputClass = (field) =>
    `w-full rounded-lg border bg-raised px-4 py-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20 ${
      fieldErrors[field] ? "border-danger" : "border-line-strong"
    }`;

  if (result) {
    return (
      <AuthShell>
          <div className="rounded-xl border border-line bg-surface px-6 py-8">
            <h1 className="mb-3 text-[20px] font-medium text-ink">Organization created</h1>
            <p className="mb-6 text-[14px] leading-relaxed text-ink-secondary">
              Share this invite code with your team so they can join. Write it
              down somewhere safe — you'll need it yourself to log back in.
            </p>

            <div className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-line-strong bg-raised px-4 py-3">
              <span className="font-mono text-[16px] font-medium tracking-[0.04em] text-ink">{result.inviteCode}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
                aria-label="Copy invite code"
              >
                {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="h-11 w-full rounded-lg bg-accent px-5 text-[14px] font-medium text-white transition-colors duration-150 ease-ui hover:bg-accent-hover"
            >
              Continue
            </button>
          </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 rounded-xl border border-line bg-surface p-6" noValidate>
          <h1 className="text-[24px] font-medium text-ink">Create your organization</h1>
          <p className="-mt-2 mb-2 text-[14px] text-ink-secondary">
            You'll be the first admin. Choose an invite code your team will use to join.
          </p>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="orgName">Organization name</label>
            <input
              id="orgName"
              name="orgName"
              type="text"
              value={form.orgName}
              placeholder="Organization name"
              onChange={handleChange}
              className={inputClass("orgName")}
            />
            <FieldError message={fieldErrors.orgName} />
          </div>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="name">Full Name</label>
            <input
              id="name"
              name="name"
              type="text"
              value={form.name}
              placeholder="Your full name"
              onChange={handleChange}
              autoComplete="name"
              className={inputClass("name")}
            />
            <FieldError message={fieldErrors.name} />
          </div>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              value={form.username}
              placeholder="Username"
              onChange={handleChange}
              autoComplete="username"
              className={inputClass("username")}
            />
            <FieldError message={fieldErrors.username} />
          </div>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="inviteCode">Invite code</label>
            <input
              id="inviteCode"
              name="inviteCode"
              type="text"
              value={form.inviteCode}
              placeholder="Invite code for your team"
              onChange={handleChange}
              autoComplete="off"
              autoCapitalize="characters"
              className={inputClass("inviteCode")}
            />
            <FieldError message={fieldErrors.inviteCode} />
          </div>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                placeholder="Password (min. 8 characters)"
                onChange={handleChange}
                autoComplete="new-password"
                className={`${inputClass("password")} pr-14`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <FieldError message={fieldErrors.password} />
          </div>

          <div className="flex flex-col gap-1">
            <label className="sr-only" htmlFor="confirmPassword">Confirm Password</label>
            <div className="relative">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                value={form.confirmPassword}
                placeholder="Confirm password"
                onChange={handleChange}
                autoComplete="new-password"
                className={`${inputClass("confirmPassword")} pr-14`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showConfirmPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <FieldError message={fieldErrors.confirmPassword} />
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
            {loading ? "Creating..." : "Create organization"}
          </button>

          <p className="mt-2 text-center text-[13px] text-ink-secondary">
            Joining an existing organization?{" "}
            <Link to="/register" className="font-medium text-accent underline underline-offset-2">
              Register with an invite code
            </Link>
          </p>
        </form>
    </AuthShell>
  );
};

export default CreateOrganization;