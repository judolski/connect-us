import Link from "next/link";
import UserForm from "./signupForm";
import Image from "next/image";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SignupPage() {
  return (
    <div className="flex-1 flex flex-col p-6 sm:p-8 overflow-y-auto bg-white dark:bg-slate-900">
      <div className="flex justify-end">
        <ThemeToggle size="sm" />
      </div>

      <div className="w-full max-w-sm mx-auto flex flex-col space-y-6 my-auto py-4">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center shadow-sm">
            <Image
              src="/images/connect-us-logo.png"
              width={44}
              height={44}
              alt="ConnectUs logo"
              className="rounded-xl"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create your account
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Join ConnectUs and start messaging instantly
          </p>
        </div>

        <UserForm />

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link
            className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
            href="/login"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
