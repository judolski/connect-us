"use client";

import React, { useEffect, useState } from "react";
import {
  Phone,
  Mail,
  User2,
  Pencil,
  LogOut,
  Check,
  X,
  Calendar,
} from "lucide-react";
import api from "@/lib/axios";
import { IUser } from "@/types/user";
import Loader from "@/components/loader";
import { useAuthStore } from "@/stores/authStore";
import { ThemeToggle } from "@/components/ThemeToggle";
import { toast } from "@/components/ui/Toast";

function getInitials(firstName: string, lastName: string) {
  return (
    (firstName?.[0] || "").toUpperCase() + (lastName?.[0] || "").toUpperCase()
  );
}

const UserProfile = () => {
  const { clearAuth } = useAuthStore();

  const [mounted, setMounted] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profileName, setProfileName] = useState({
    firstName: "",
    lastName: "",
  });
  const [profile, setProfile] = useState<IUser>({
    id: "",
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    status: "active",
    createdAt: "",
  });

  useEffect(() => {
    setMounted(true);
    setLoading(true);
    api
      .get("/api/users/profile")
      .then((res) => {
        if (res.data.success) {
          const { data } = res.data;
          setProfile(data);
          setProfileName({
            firstName: data.firstName,
            lastName: data.lastName,
          });
        } else {
          toast.error(res.data.message || "Failed to load profile");
        }
      })
      .catch(() => {
        toast.error("Failed to load profile");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setProfile({ ...profile, [e.target.name]: e.target.value });
  };

  const handleSave = () => {
    setSaving(true);
    api
      .put("/api/users/profile", profile)
      .then((res) => {
        if (res.data.success) {
          const { data } = res.data;
          setProfile(data);
          setProfileName({
            firstName: data.firstName,
            lastName: data.lastName,
          });
          setEditing(false);
          toast.success("Profile updated");
        } else {
          toast.error(res.data.message || "Failed to update profile");
        }
      })
      .catch(() => {
        toast.error("Failed to update profile");
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const logOut = () => {
    clearAuth();
    window.location.href = "/login";
  };

  if (loading) return <Loader type="profile" />;
  if (!mounted) return null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-slate-900">
      {/* Top gradient banner */}
      <div className="relative h-28 bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 px-5 pt-4 flex justify-between items-start">
        <h1 className="text-lg font-bold text-white">Profile</h1>
        <ThemeToggle variant="dropdown" showLabel />
      </div>

      {/* Avatar & Name */}
      <div className="px-6 pb-6">
        <div className="flex items-end justify-between -mt-12 mb-4">
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 border-4 border-white dark:border-slate-900 shadow-lg flex items-center justify-center text-3xl text-white font-bold select-none">
            {getInitials(profileName.firstName, profileName.lastName)}
          </div>

          <div className="flex items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {profileName.firstName} {profileName.lastName}
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`w-2 h-2 rounded-full ${
                profile.status === "offline" ? "bg-slate-400" : "bg-emerald-500"
              }`}
            />
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">
              {profile.status || "online"}
            </span>
          </div>
        </div>

        {/* Info Cards */}
        <div className="space-y-3">
          {[
            {
              label: "First Name",
              name: "firstName",
              type: "text",
              value: profile.firstName,
              icon: User2,
              disabled: !editing,
            },
            {
              label: "Last Name",
              name: "lastName",
              type: "text",
              value: profile.lastName,
              icon: User2,
              disabled: !editing,
            },
            {
              label: "Email",
              name: "email",
              type: "email",
              value: profile.email,
              icon: Mail,
              disabled: !editing,
            },
            {
              label: "Phone Number",
              name: "phoneNumber",
              type: "tel",
              value: profile.phoneNumber,
              icon: Phone,
              disabled: true,
            },
          ].map(({ label, name, type, value, icon: Icon, disabled }) => (
            <div
              key={name}
              className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
            >
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                {label}
              </label>
              <div className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-indigo-500 shrink-0" />
                <input
                  type={type}
                  name={name}
                  value={value}
                  onChange={handleChange}
                  disabled={disabled}
                  className="w-full bg-transparent text-sm font-medium text-slate-900 dark:text-white outline-none disabled:text-slate-600 dark:disabled:text-slate-300"
                />
              </div>
            </div>
          ))}

          {profile.createdAt && (
            <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Joined
                </div>
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {new Date(profile.createdAt).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Logout */}
        <button
          type="button"
          onClick={logOut}
          className="mt-6 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 text-red-600 dark:text-red-400 border border-red-200/80 dark:border-red-900/60 font-semibold text-sm transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};

export default UserProfile;
