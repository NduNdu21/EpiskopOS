import { useState } from "react";
import { loginUser } from "../api";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import AuthShell from "../components/AuthShell";

const validate = (form) => {
  const errors = {};
  if (!form.username.trim()) {
    errors.username = "Username is required.";
  }
  if (!form.inviteCode.trim()) {
    errors.inviteCode = "Organization invite code is required.";
  }
  if (!form.password) {
    errors.password = "Password is required.";
  } else if (form.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  return errors;
};

const FieldError = ({ message }) =>
  message ? <p className="mt-2 pl-1 text-[12px] text-danger">{message}</p> : null;

const Login = () => {
  const [form, setForm] = useState({ username: "", inviteCode: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
      const data = await loginUser(form);
      const token = data?.token;
      const role = data?.role;
      if (token) {
        localStorage.setItem("token", token);
        localStorage.setItem("role", role);
        navigate("/");
      }
    } catch (err) {
      setServerError(err.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
        <form onSubmit={handleSubmit} className="flex w-full flex-col rounded-xl border border-line bg-surface p-6" noValidate>
          <h1 className="mb-1 text-[24px] font-medium text-ink">Sign in</h1>
          <p className="mb-6 text-[14px] text-ink-secondary">Use your username and organization invite code</p>

          <div className="flex flex-col gap-1 mb-4">
            <label className="sr-only" htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              placeholder="Username"
              value={form.username}
              onChange={handleChange}
              autoComplete="username"
              className={`w-full rounded-lg border bg-raised px-4 py-3 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20 ${
                fieldErrors.username ? "border-danger" : "border-line-strong"
              }`}
            />
            <FieldError message={fieldErrors.username} />
          </div>

          <div className="flex flex-col gap-1 mb-4">
            <label className="sr-only" htmlFor="inviteCode">Organization invite code</label>
            <input
              id="inviteCode"
              name="inviteCode"
              type="text"
              placeholder="Organization invite code"
              value={form.inviteCode}
              onChange={handleChange}
              className={`w-full rounded-lg border bg-raised px-4 py-3 font-mono text-[14px] text-ink placeholder:font-sans placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20 ${
                fieldErrors.inviteCode ? "border-danger" : "border-line-strong"
              }`}
            />
            <FieldError message={fieldErrors.inviteCode} />
          </div>

          <div className="flex flex-col gap-1 mb-4">
            <label className="sr-only" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
                className={`w-full rounded-lg border bg-raised px-4 py-3 pr-12 text-[14px] text-ink placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent/20 ${
                  fieldErrors.password ? "border-danger" : "border-line-strong"
                }`}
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

          {serverError && (
            <p className="mt-3 rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-[14px] text-danger">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 h-11 rounded-lg bg-accent px-5 text-[14px] font-medium text-white transition-colors duration-150 ease-ui hover:bg-accent-hover active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>

          <p className="mt-6 text-[13px] text-ink-secondary">
            Need an account?{" "}
            <Link to="/register" className="font-medium text-accent underline underline-offset-2">
              Register
            </Link>
          </p>
        </form>
    </AuthShell>
  );
};

export default Login;