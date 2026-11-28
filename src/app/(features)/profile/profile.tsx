"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Phone,
  Mail,
  User2,
  Pencil,
  LogOut,
  Check,
  X,
  Calendar,
  Camera,
  Trash2,
  ShieldCheck,
  Ban,
  ChevronRight,
  Bell,
  Volume2,
  VolumeX,
} from "lucide-react";
import api from "@/lib/axios";
import { IUser } from "@/types/user";
import Loader from "@/components/loader";
import { useAuthStore } from "@/stores/authStore";
import { ThemeToggle } from "@/components/ThemeToggle";
import { toast } from "@/components/ui/Toast";
import { useFileUpload } from "@/hooks/useFileUpload";
import { ImageLightbox } from "@/components/ImageLightbox";
import { BlockedUsersModal } from "@/components/BlockedUsersModal";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import {
  isSoundEnabled,
  setSoundEnabled,
  playNotificationSound,
  requestNotificationPermission,
} from "@/utils/notification";
import { registerWebPush } from "@/hooks/useGlobalUnreadSync";

function getInitials(firstName: string, lastName: string) {
  return (
    (firstName?.[0] || "").toUpperCase() + (lastName?.[0] || "").toUpperCase()
  );
}

const UserProfile = () => {
  const { clearAuth, authDataValue, setAuth } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    profileImage: null,
    status: "online",
    createdAt: "",
  });
  const [draft, setDraft] = useState<IUser>(profile);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showBlockedModal, setShowBlockedModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(true);
  const [notifPermission, setNotifPermission] = useState<string>("default");

  const { uploadImage, isLoading: isUploadingAvatar } = useFileUpload({
    showToast: false,
    maxSize: 5 * 1024 * 1024,
  });

  useEffect(() => {
    setSoundEnabledState(isSoundEnabled());
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
    setMounted(true);
    setLoading(true);
    api
      .get("/api/users/profile")
      .then((res) => {
        if (res.data.success) {
          const { data } = res.data;
          setProfile(data);
          setDraft(data);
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
    setDraft({ ...draft, [e.target.name]: e.target.value });
  };

  const syncAuthStore = (updated: IUser) => {
    if (authDataValue) {
      setAuth({
        ...authDataValue,
        firstName: updated.firstName,
        lastName: updated.lastName,
        email: updated.email,
        profileImage: updated.profileImage ?? null,
      });
    }
  };

  const handleAvatarSelected = async (file: File) => {
    try {
      const result = await uploadImage(file);
      if (!result.url) throw new Error("Upload failed");

      const res = await api.put("/api/users/profile", {
        profileImage: result.url,
      });

      if (res.data.success) {
        const updated = res.data.data;
        setProfile(updated);
        setDraft(updated);
        syncAuthStore(updated);
        toast.success("Profile picture updated");
      } else {
        toast.error(res.data.message || "Failed to save profile picture");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload profile picture");
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      const res = await api.put("/api/users/profile", {
        profileImage: null,
      });
      if (res.data.success) {
        const updated = res.data.data;
        setProfile(updated);
        setDraft(updated);
        syncAuthStore(updated);
        toast.success("Profile picture removed");
      }
    } catch {
      toast.error("Failed to remove profile picture");
    }
  };

  const handleSave = () => {
    setSaving(true);
    const trimmedEmail = draft.email?.trim() || "";
    api
      .put("/api/users/profile", {
        firstName: draft.firstName.trim(),
        lastName: draft.lastName.trim(),
        ...(trimmedEmail ? { email: trimmedEmail } : { email: null }),
      })
      .then((res) => {
        if (res.data.success) {
          const { data } = res.data;
          setProfile(data);
          setDraft(data);
          setProfileName({
            firstName: data.firstName,
            lastName: data.lastName,
          });
          syncAuthStore(data);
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

  const handleCancel = () => {
    setDraft(profile);
    setEditing(false);
  };

  const logOut = () => {
    clearAuth();
    window.location.href = "/login";
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabledState(next);
    setSoundEnabled(next);
    if (next) {
      playNotificationSound();
      toast.success("Notification sound enabled");
    } else {
      toast.info("Notification sound muted");
    }
  };

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      await registerWebPush();
      toast.success("Pop-up notifications enabled!");
    } else if (perm === "denied") {
      toast.error("Notification permission denied in browser settings");
    }
  };

  if (loading) return <Loader type="profile" />;
  if (!mounted) return null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/60 dark:bg-slate-950/60">
      {/* Top gradient banner */}
      <div className="relative h-36 sm:h-44 bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-sky-300/15 blur-2xl pointer-events-none" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-4 flex justify-between items-center">
          <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            My Profile
          </h1>
          <ThemeToggle variant="dropdown" showLabel />
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-10 -mt-16 relative z-10 space-y-5">
        {/* Profile Header Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Avatar with Upload Overlay */}
              <div className="relative shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      await handleAvatarSelected(file);
                      e.target.value = "";
                    }
                  }}
                />
                <div
                  onClick={() => {
                    if (profile.profileImage) setShowImageModal(true);
                  }}
                  className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-600 border-4 border-white dark:border-slate-900 shadow-lg overflow-hidden flex items-center justify-center text-3xl text-white font-bold select-none ${
                    profile.profileImage ? "cursor-pointer hover:opacity-95" : ""
                  }`}
                  title={profile.profileImage ? "Click to view full photo" : undefined}
                >
                  {profile.profileImage ? (
                    <img
                      src={profile.profileImage}
                      alt={`${profileName.firstName} ${profileName.lastName}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(profileName.firstName, profileName.lastName)
                  )}
                  {isUploadingAvatar && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <span className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Upload profile picture"
                  title="Change profile picture"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>

              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white truncate">
                  {profileName.firstName} {profileName.lastName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {profile.email}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        profile.status === "offline"
                          ? "bg-slate-400"
                          : "bg-emerald-500"
                      }`}
                    />
                    <span className="capitalize">
                      {profile.status || "online"}
                    </span>
                  </span>
                  {profile.profileImage && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                      title="Remove profile picture"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove photo</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Edit / Save Actions */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {!editing ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              ) : (
                <span className="text-xs text-indigo-500 dark:text-indigo-400 font-medium italic">
                  Editing — save below
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Account Details Grid */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-4">
            Account Information
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              {
                label: "First Name",
                name: "firstName",
                type: "text",
                value: draft.firstName,
                icon: User2,
                disabled: !editing,
              },
              {
                label: "Last Name",
                name: "lastName",
                type: "text",
                value: draft.lastName,
                icon: User2,
                disabled: !editing,
              },
              {
                label: "Email Address",
                name: "email",
                type: "email",
                value: draft.email,
                icon: Mail,
                disabled: !editing,
              },
              {
                label: "Phone Number",
                name: "phoneNumber",
                type: "tel",
                value: draft.phoneNumber,
                icon: Phone,
                disabled: true,
                verified: true,
              },
            ].map(
              ({ label, name, type, value, icon: Icon, disabled, verified }) => (
                <div
                  key={name}
                  className={`p-3.5 rounded-2xl border transition-colors ${
                    !disabled
                      ? "border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 ring-2 ring-indigo-500/10"
                      : "border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {label}
                    </label>
                    {verified && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        <ShieldCheck className="w-3 h-3" />
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-indigo-500 shrink-0" />
                    <input
                      type={type}
                      name={name}
                      value={value}
                      onChange={handleChange}
                      disabled={disabled}
                      className="w-full min-w-0 bg-transparent text-base sm:text-sm font-medium text-slate-900 dark:text-white outline-none disabled:text-slate-600 dark:disabled:text-slate-300"
                    />
                  </div>
                </div>
              )
            )}

            {profile.createdAt && (
              <div className="sm:col-span-2 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center gap-3">
                <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Member Since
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

            {/* Save / Cancel pinned below Member Since when editing */}
            {editing && (
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? "Saving..." : "Save Profile"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Notifications & Sound Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Notifications & Sound
          </h3>

          <div className="space-y-3">
            {/* Sound Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    soundEnabled
                      ? "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Message Chime Sound</span>
                    {soundEnabled && (
                      <button
                        type="button"
                        onClick={playNotificationSound}
                        className="text-[11px] font-normal text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        (Test sound)
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Play gentle chime when messages arrive
                  </div>
                </div>
              </div>

              {/* Toggle switch */}
              <button
                type="button"
                onClick={handleToggleSound}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  soundEnabled ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Toggle notification sound"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    soundEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Background / Screen Notifications */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Pop-up Notifications
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Show notification popups when page is minimized
                  </div>
                </div>
              </div>

              <div>
                {notifPermission === "granted" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                    <Check className="w-3 h-3" />
                    Allowed
                  </span>
                ) : notifPermission === "denied" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
                    Blocked
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    Enable
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Privacy & Safety Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
            Privacy & Safety
          </h3>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Change Password
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Update your account password
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={() => setShowBlockedModal(true)}
              className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <Ban className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Blocked Contacts
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    View and manage contacts you have blocked
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Sign Out */}
        <button
          type="button"
          onClick={logOut}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 text-red-600 dark:text-red-400 border border-red-200/80 dark:border-red-900/60 font-semibold text-sm transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Full-Screen Profile Picture Lightbox */}
      <ImageLightbox
        isOpen={showImageModal}
        onClose={() => setShowImageModal(false)}
        imageUrl={profile.profileImage}
        title={`${profileName.firstName} ${profileName.lastName}`}
        subtitle={profile.email}
      />

      {/* Blocked Users Manager Modal */}
      <BlockedUsersModal
        isOpen={showBlockedModal}
        onClose={() => setShowBlockedModal(false)}
      />

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
      />
    </div>
  );
};

export default UserProfile;
