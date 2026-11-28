"use client";

import api from "@/lib/axios";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User, Mail, Phone, Lock, CheckCircle2, ArrowRight, Eye, EyeOff, AlertCircle } from "lucide-react";

export type UserFormData = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
  [key: string]: string;
};

export default function UserForm() {
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState<UserFormData>({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    try {
      const res = await api.post("/api/new-user", formData);
      const { success: ok, message } = res.data;

      if (ok) {
        setSuccess(true);
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          phoneNumber: "",
          password: "",
        });
        // Redirect to login after 2s
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      } else {
        setError(message || "Could not create account");
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to create account. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isClient) return null;

  // Success state — full card
  if (success) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Account Created!</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Your account is ready. Redirecting you to sign in…
          </p>
        </div>
        <div className="w-6 h-6 border-2 border-indigo-400/40 border-t-indigo-500 rounded-full animate-spin mt-2" />
      </div>
    );
  }

  const textFields = [
    { label: "First Name", name: "firstName", type: "text", icon: User, placeholder: "Jane", autoComplete: "given-name" },
    { label: "Last Name", name: "lastName", type: "text", icon: User, placeholder: "Doe", autoComplete: "family-name" },
    { label: "Email", name: "email", type: "email", icon: Mail, placeholder: "jane@example.com", autoComplete: "email" },
    { label: "Phone Number", name: "phoneNumber", type: "tel", icon: Phone, placeholder: "08012345678", autoComplete: "tel" },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5 w-full">
      {/* Text fields */}
      {textFields.map(({ label, name, type, icon: Icon, placeholder, autoComplete }) => (
        <div key={name} className="space-y-1.5">
          <label
            htmlFor={name}
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            {label}
          </label>
          <div className="relative group">
            <Icon className="w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
            <input
              id={name}
              name={name}
              type={type}
              value={formData[name]}
              onChange={handleChange}
              placeholder={placeholder}
              autoComplete={autoComplete}
              className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/70 focus:border-transparent transition-all"
              required
            />
          </div>
        </div>
      ))}

      {/* Password field with show/hide */}
      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
        >
          Password
        </label>
        <div className="relative group">
          <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={formData.password}
            onChange={handleChange}
            placeholder="••••••••"
            autoComplete="new-password"
            className="w-full pl-10 pr-11 py-3 rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/70 focus:border-transparent transition-all"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-800/50 px-4 py-3">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <span className="text-xs font-medium text-red-700 dark:text-red-300 leading-relaxed">{error}</span>
        </div>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-2xl shadow-lg shadow-indigo-500/30 transition-all active:scale-[0.98] cursor-pointer mt-1"
      >
        {loading ? (
          <>
            <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create Account</span>
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </form>
  );
}
