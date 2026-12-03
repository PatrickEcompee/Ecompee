"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { RefreshCw, UserPlus, UsersRound, X } from "lucide-react";
import {
  getTeam,
  inviteTeamMember,
  revokeTeamInvitation,
  updateTeamMember,
  type TeamInvitation,
  type TeamMember,
} from "@/frontend/services/team";

type Member = TeamMember;
type Invitation = TeamInvitation;
const control =
  "rounded-lg border border-[var(--border)] bg-[#14283a] px-3 py-2 text-body-small text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]";

export function TeamOverview({ organizationId }: { organizationId: string }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Member["role"]>("contractor_reviewer");
  const applyTeam = useCallback((result: { members: Member[]; invitations: Invitation[] }) => {
    setMembers(result.members);
    setInvitations(result.invitations);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      applyTeam(await getTeam(organizationId));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Team could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [applyTeam, organizationId]);

  useEffect(() => {
    let active = true;
    getTeam(organizationId)
      .then((result) => {
        if (active) applyTeam(result);
      })
      .catch((error: unknown) => {
        if (active)
          toast.error(error instanceof Error ? error.message : "Team could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyTeam, organizationId]);

  async function updateMember(memberId: string, values: Partial<Pick<Member, "role" | "status">>) {
    setBusy(memberId);
    try {
      const result = await updateTeamMember(organizationId, memberId, values);
      toast.success(result.message);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Member could not be updated.");
    } finally {
      setBusy("");
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("invite");
    try {
      await inviteTeamMember(organizationId, email, role);
      toast.success("Invitation sent. They have 48 hours to accept it.");
      setEmail("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Invitation could not be sent.");
    } finally {
      setBusy("");
    }
  }

  async function revoke(invitationId: string) {
    setBusy(invitationId);
    try {
      const result = await revokeTeamInvitation(organizationId, invitationId);
      toast.success(result.message);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Invitation could not be revoked.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">COMPANY WORKSPACE</p>
          <h1>Team</h1>
          <p>Manage workspace members, roles and invitations.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh team"
          className={control}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-subheading font-semibold">Team members</h2>
              <p className="text-body-small mt-1 text-[var(--muted)]">
                {members.length} members in this workspace
              </p>
            </div>
            <UsersRound className="text-[var(--accent)]" size={20} />
          </div>
          {loading ? (
            <p className="text-body-small py-10 text-center text-[var(--muted)]">Loading team...</p>
          ) : members.length === 0 ? (
            <p className="text-body-small py-10 text-center text-[var(--muted)]">
              No members found.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border)]">
              {members.map((member) => (
                <div key={member.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="text-body-small grid size-10 shrink-0 place-items-center rounded-full bg-green-950 font-semibold text-[var(--accent)]">
                    {member.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                  <div className="min-w-[140px] flex-1">
                    <strong className="text-body-small block">{member.name}</strong>
                    <span className="text-metadata text-[var(--muted)]">{member.email}</span>
                  </div>
                  {member.isOwner ? (
                    <span className="text-metadata rounded-full border border-[var(--accent)]/40 bg-green-950/50 px-3 py-2 font-semibold text-[var(--accent)]">
                      Owner
                    </span>
                  ) : (
                    <>
                      <select
                        aria-label={`Role for ${member.name}`}
                        value={member.role}
                        onChange={(event) =>
                          void updateMember(member.id, {
                            role: event.target.value as Member["role"],
                          })
                        }
                        disabled={busy === member.id}
                        className={control}
                      >
                        <option value="contractor_admin">Company Admin</option>
                        <option value="contractor_reviewer">Staff / Reviewer</option>
                      </select>
                      <select
                        aria-label={`Status for ${member.name}`}
                        value={member.status}
                        onChange={(event) =>
                          void updateMember(member.id, {
                            status: event.target.value as Member["status"],
                          })
                        }
                        disabled={busy === member.id}
                        className={control}
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
        <div className="space-y-4">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-subheading font-semibold">Invite a teammate</h2>
            <p className="text-body-small mt-1 text-[var(--muted)]">
              We’ll email a secure invitation link that expires in 48 hours.
            </p>
            <form onSubmit={invite} className="mt-4 grid gap-3">
              <label className="text-body-small grid gap-1">
                Work email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={control}
                />
              </label>
              <label className="text-body-small grid gap-1">
                Workspace role
                <select
                  value={role}
                  onChange={(event) => setRole(event.target.value as Member["role"])}
                  className={control}
                >
                  <option value="contractor_reviewer">Staff / Reviewer</option>
                  <option value="contractor_admin">Company Admin</option>
                </select>
              </label>
              <button
                disabled={busy === "invite"}
                className="text-button inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-[#061626] disabled:opacity-60"
              >
                <UserPlus size={16} />
                {busy === "invite" ? "Sending…" : "Send invitation"}
              </button>
            </form>
          </section>
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-subheading font-semibold">Pending invitations</h2>
            {!loading && invitations.length === 0 ? (
              <p className="text-body-small mt-3 text-[var(--muted)]">No pending invitations.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <strong className="text-body-small block truncate">{invitation.email}</strong>
                      <small className="text-metadata text-[var(--muted)]">
                        {invitation.role === "contractor_admin"
                          ? "Company Admin"
                          : "Staff / Reviewer"}{" "}
                        · Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                      </small>
                    </div>
                    <button
                      type="button"
                      disabled={busy === invitation.id}
                      aria-label={`Revoke invitation for ${invitation.email}`}
                      onClick={() => void revoke(invitation.id)}
                      className="rounded-lg p-2 text-[var(--muted)] hover:text-red-400 disabled:opacity-50"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
