"use client";

import { useEffect, useState, type FormEvent } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MfaSettings } from "@/frontend/features/account/mfa-settings";
import { PasswordInput } from "@/frontend/components/ui/password-input";
import {
  changeMyPassword,
  getMyProfile,
  updateMyProfile,
  type UserProfile,
} from "@/frontend/services/profile";

const panel =
  "rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-dashboard-card";
const field =
  "h-dashboard-control w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";
const caption =
  "mb-2 block text-metadata font-semibold tracking-[.12em] text-[var(--muted)] uppercase";
const primary =
  "text-body-small rounded-xl bg-[var(--accent)] px-4 py-2 font-semibold text-[#061626] disabled:cursor-not-allowed disabled:opacity-50";

export function AccountProfile({
  roleLabel,
  initialName,
  initialEmail,
  onNameChange,
  showMfa = true,
}: {
  roleLabel: string;
  initialName?: string | null;
  initialEmail?: string | null;
  onNameChange?: (name: string) => void;
  showMfa?: boolean;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile>({
    name: initialName ?? "",
    email: initialEmail ?? "",
    jobTitle: "",
    contactNumber: "",
  });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((result) => {
        if (!active) return;
        setProfile(result);
        onNameChange?.(result.name);
      })
      .catch((error) => {
        if (!active) return;
        setProfileError(error instanceof Error ? error.message : "Profile could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onNameChange]);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError("");
    try {
      const updated = await updateMyProfile({
        name: profile.name,
        jobTitle: profile.jobTitle,
        contactNumber: profile.contactNumber,
      });
      setProfile(updated);
      onNameChange?.(updated.name);
      router.refresh();
      toast.success("Profile updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Profile could not be updated.";
      setProfileError(message);
      toast.error(message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingPassword(true);
    setPasswordError("");
    try {
      await changeMyPassword({ currentPassword, newPassword, confirmPassword });
      setPasswordSaved(true);
      window.setTimeout(() => {
        void signOut({ callbackUrl: "/login" });
      }, 1000);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Password could not be changed.";
      setPasswordError(message);
      toast.error(message);
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section className={panel}>
        <h2 className="text-card-title font-semibold">Your details</h2>
        <p className="text-body-small mt-2 text-[var(--muted)]">
          Update the personal details shown on your {roleLabel} account.
        </p>
        <form className="mt-4 space-y-4" onSubmit={submitProfile}>
          <label className="block">
            <span className={caption}>Full name</span>
            <input
              className={field}
              autoComplete="name"
              maxLength={120}
              minLength={2}
              required
              value={profile.name}
              disabled={loading || savingProfile}
              onChange={(event) => setProfile({ ...profile, name: event.target.value })}
            />
          </label>
          <label className="block">
            <span className={caption}>Job title</span>
            <input
              className={field}
              autoComplete="organization-title"
              maxLength={120}
              value={profile.jobTitle}
              disabled={loading || savingProfile}
              onChange={(event) => setProfile({ ...profile, jobTitle: event.target.value })}
            />
          </label>
          <label className="block">
            <span className={caption}>Contact number</span>
            <input
              className={field}
              type="tel"
              autoComplete="tel"
              maxLength={32}
              value={profile.contactNumber}
              disabled={loading || savingProfile}
              onChange={(event) => setProfile({ ...profile, contactNumber: event.target.value })}
            />
          </label>
          <label className="block">
            <span className={caption}>Sign-in email</span>
            <input className={field} type="email" value={profile.email} readOnly />
          </label>
          {profileError && (
            <p role="alert" className="text-metadata text-red-300">
              {profileError}
            </p>
          )}
          <button className={primary} type="submit" disabled={loading || savingProfile}>
            {savingProfile ? "Saving…" : "Save profile"}
          </button>
        </form>
      </section>

      <section className={panel}>
        <h2 className="text-card-title font-semibold">Account security</h2>
        <p className="text-body-small mt-2 text-[var(--muted)]">
          Change your password. You will be signed out from all sessions after it is updated.
        </p>
        {passwordSaved ? (
          <p role="status" className="text-body-small mt-4 text-[var(--accent)]">
            Password updated. Signing you out…
          </p>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={submitPassword}>
            <label className="block">
              <span className={caption}>Current password</span>
              <PasswordInput
                className={field}
                autoComplete="current-password"
                required
                value={currentPassword}
                disabled={savingPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
            <label className="block">
              <span className={caption}>New password</span>
              <PasswordInput
                className={field}
                autoComplete="new-password"
                minLength={6}
                maxLength={128}
                required
                value={newPassword}
                disabled={savingPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label className="block">
              <span className={caption}>Confirm new password</span>
              <PasswordInput
                className={field}
                autoComplete="new-password"
                minLength={6}
                maxLength={128}
                required
                value={confirmPassword}
                disabled={savingPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
            {passwordError && (
              <p role="alert" className="text-metadata text-red-300">
                {passwordError}
              </p>
            )}
            <button className={primary} type="submit" disabled={savingPassword}>
              {savingPassword ? "Updating…" : "Update password"}
            </button>
          </form>
        )}
        {showMfa && (
          <div className="mt-5 border-t border-[var(--border)] pt-5">
            <MfaSettings />
          </div>
        )}
      </section>
    </div>
  );
}
