import Link from "next/link";
import LoginForm from "./loginForm";
import Image from "next/image";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MessageCircle, Shield, Zap } from "lucide-react";

export default function LoginPage() {
  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950">
      {/* Hero gradient banner */}
      <div className="relative shrink-0 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 px-6 pt-10 pb-16 overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute bottom-0 -left-6 w-32 h-32 rounded-full bg-violet-400/20 blur-xl" />
          <div className="absolute top-6 left-1/2 w-24 h-24 rounded-full bg-indigo-300/10 blur-xl" />
        </div>

        {/* Theme toggle top-right */}
        <div className="absolute top-4 right-4 z-10">
          <ThemeToggle size="sm" />
        </div>

        {/* Logo + heading */}
        <div className="relative z-10 max-w-sm mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center shadow-lg">
              <Image
                src="/images/connect-us-logo.png"
                width={32}
                height={32}
                alt="ConnectUs logo"
                className="rounded-xl"
              />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">ConnectUs</span>
          </div>

          <h1 className="text-3xl font-extrabold text-white leading-tight mb-2">
            Welcome back 👋
          </h1>
          <p className="text-indigo-200 text-sm leading-relaxed">
            Sign in to continue your conversations and stay connected with people that matter.
          </p>

          {/* Feature pills */}
          <div className="flex flex-wrap gap-2 mt-5">
            {[
              { icon: MessageCircle, label: "Real-time chat" },
              { icon: Shield, label: "Secure & private" },
              { icon: Zap, label: "Instant delivery" },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-1.5 bg-white/15 backdrop-blur-sm border border-white/20 rounded-full px-3 py-1"
              >
                <Icon className="w-3 h-3 text-indigo-200" />
                <span className="text-xs text-white/90 font-medium">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form card — overlaps the banner */}
      <div className="relative z-10 -mt-6 flex-1 flex flex-col">
        <div className="bg-white dark:bg-slate-900 rounded-t-3xl shadow-xl flex-1 flex flex-col">
          <div className="w-full max-w-sm mx-auto px-6 pt-7 pb-8 flex flex-col flex-1">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Sign in</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Enter your credentials to access your account
              </p>
            </div>

            <LoginForm />

            <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Don&apos;t have an account?{" "}
              <Link
                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                href="/create-account"
              >
                Create one
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
