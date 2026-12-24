"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Crown, Mail, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Field } from "@/components/shared/form-field";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ADMIN_ROLES, ROLE_LABELS, formatDate, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Invitation, Membership, Paginated, Role } from "@/lib/types";

const inviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["owner", "admin", "manager", "staff"]),
});
type InviteValues = z.infer<typeof inviteSchema>;

export default function TeamPage() {
  const { org, role, can } = useOrg();
  const { user, refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const base = `/app/${org.slug}`;
  const canManage = can(ADMIN_ROLES);
  const [newInvite, setNewInvite] = useState<Invitation | null>(null);
  const [copied, setCopied] = useState(false);

  const inviteRoleOptions: Role[] = role === "owner" ? ["admin", "manager", "staff"] : ["manager", "staff"];

  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", role: role === "owner" ? "manager" : "staff" },
  });

  const membersKey = ["members", org.id];
  const invitationsKey = ["invitations", org.id];

  const members = useQuery({
    queryKey: membersKey,
    queryFn: () => api.get<Paginated<Membership>>(`/api/v1/organizations/${org.id}/members/`, org.id, { page_size: 100 }),
    enabled: canManage,
  });
  const invitations = useQuery({
    queryKey: invitationsKey,
    queryFn: () => api.get<Paginated<Invitation>>(`/api/v1/organizations/${org.id}/invitations/`, org.id, { page_size: 100 }),
    enabled: canManage,
  });

  const invite = useMutation({
    mutationFn: (values: InviteValues) =>
      api.post<Invitation>(`/api/v1/organizations/${org.id}/invitations/`, values, org.id),
    onSuccess: (data) => {
      toast.success(`Invitation created for ${data.email}.`);
      setNewInvite(data);
      setCopied(false);
      form.reset({ email: "", role: form.getValues("role") });
      queryClient.invalidateQueries({ queryKey: invitationsKey });
    },
    onError: (error) => {
      const errors = fieldErrors(error);
      if (errors.email?.[0]) form.setError("email", { message: errors.email[0] });
      if (errors.role?.[0]) form.setError("role", { message: errors.role[0] });
      toast.error(errorMessage(error));
    },
  });

  const changeRole = useMutation({
    mutationFn: ({ memberId, newRole }: { memberId: string; newRole: Role }) =>
      api.patch<Membership>(`/api/v1/organizations/${org.id}/members/${memberId}/`, { role: newRole }, org.id),
    onSuccess: async () => {
      toast.success("Member role updated.");
      await queryClient.invalidateQueries({ queryKey: membersKey });
      await refreshMe();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const removeMember = useMutation({
    mutationFn: (memberId: string) =>
      api.delete(`/api/v1/organizations/${org.id}/members/${memberId}/`, org.id),
    onSuccess: async () => {
      toast.success("Member removed from the workspace.");
      await queryClient.invalidateQueries({ queryKey: membersKey });
      await refreshMe();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const transfer = useMutation({
    mutationFn: (memberId: string) =>
      api.post(`/api/v1/organizations/${org.id}/transfer-ownership/`, { membership_id: memberId }, org.id),
    onSuccess: async () => {
      toast.success("Ownership transferred. You are now an admin in this workspace.");
      await queryClient.invalidateQueries({ queryKey: membersKey });
      await refreshMe();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const revoke = useMutation({
    mutationFn: (invitationId: string) =>
      api.delete(`/api/v1/organizations/${org.id}/invitations/${invitationId}/`, org.id),
    onSuccess: () => {
      toast.success("Invitation revoked.");
      queryClient.invalidateQueries({ queryKey: invitationsKey });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const copyInviteLink = async () => {
    if (!newInvite?.invite_url) return;
    try {
      await navigator.clipboard.writeText(newInvite.invite_url);
      setCopied(true);
      toast.success("Invite link copied.");
    } catch {
      toast.error("Could not copy automatically. Select the link and copy it manually.");
    }
  };

  if (!canManage) {
    return (
      <EmptyState
        title="Team management is restricted"
        description="Only owners and admins can manage members and invitations."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/dashboard`}>Back to overview</Link>
          </Button>
        }
      />
    );
  }

  const memberRows = members.data?.results ?? [];
  const invitationRows = invitations.data?.results ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team members"
        description="Invite people to this workspace and control their role. Roles decide what each person can see and do."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invite a member</CardTitle>
          <CardDescription>
            No email is sent in this environment. Share the generated invite link with the person directly. Links expire after 7 days.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={form.handleSubmit((values) => invite.mutate(values))}
            className="grid gap-3 sm:grid-cols-[1fr_170px_auto] sm:items-start"
            noValidate
          >
            <Field label="Email address" htmlFor="invite-email" required error={form.formState.errors.email?.message}>
              <Input id="invite-email" type="email" placeholder="teammate@example.com" {...form.register("email")} />
            </Field>
            <Field label="Role" required error={form.formState.errors.role?.message}>
              <Select value={form.watch("role")} onValueChange={(value) => form.setValue("role", value as InviteValues["role"])}>
                <SelectTrigger className="w-full" aria-label="Invitation role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {inviteRoleOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {ROLE_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="pt-0 sm:pt-6">
              <Button type="submit" className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={invite.isPending}>
                <UserPlus className="size-4" /> {invite.isPending ? "Inviting…" : "Create invite"}
              </Button>
            </div>
          </form>
          {newInvite?.invite_url ? (
            <div className="rounded-lg border border-[var(--brand)]/30 bg-[var(--brand-soft)]/60 p-4">
              <p className="text-sm font-medium">Invite link for {newInvite.email} ({ROLE_LABELS[newInvite.role]})</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Share this link now. It is shown only once and expires {formatDateTime(newInvite.expires_at)}.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input readOnly value={newInvite.invite_url} className="flex-1 bg-background font-mono text-xs" aria-label="Invite link" />
                <Button type="button" variant="outline" onClick={copyInviteLink}>
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Members</h2>
        {members.isLoading ? (
          <LoadingState rows={4} />
        ) : members.isError ? (
          <ErrorState message={errorMessage(members.error)} onRetry={() => members.refetch()} />
        ) : memberRows.length === 0 ? (
          <EmptyState title="No members found" />
        ) : (
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {memberRows.map((member) => {
                const isSelf = member.user.id === user?.id;
                const isOwnerRow = member.role === "owner";
                const roleOptions: Role[] =
                  role === "owner"
                    ? ["owner", "admin", "manager", "staff"]
                    : member.role === "admin"
                      ? ["admin", "manager", "staff"]
                      : ["manager", "staff"];
                const canEditRole = !isSelf && (role === "owner" || (!isOwnerRow && member.role !== "admin"));
                const canRemove = !isSelf && (role === "owner" ? !isOwnerRow : member.role === "manager" || member.role === "staff");
                const canTransfer = role === "owner" && !isSelf && !isOwnerRow && member.status === "active";
                return (
                  <TableRow key={member.id}>
                    <TableCell>
                      <p className="text-sm font-medium">
                        {member.user.display_name}
                        {isSelf ? <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span> : null}
                      </p>
                      <p className="text-xs text-muted-foreground">{member.user.email}</p>
                    </TableCell>
                    <TableCell>
                      {canEditRole ? (
                        <Select
                          value={member.role}
                          onValueChange={(value) => changeRole.mutate({ memberId: member.id, newRole: value as Role })}
                          disabled={changeRole.isPending}
                        >
                          <SelectTrigger className="w-36" aria-label={`Role for ${member.user.display_name}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {roleOptions.map((option) => (
                              <SelectItem key={option} value={option}>
                                {ROLE_LABELS[option]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <StatusBadge
                          label={ROLE_LABELS[member.role] ?? member.role}
                          tone={member.role === "owner" ? "warning" : member.role === "admin" ? "info" : "neutral"}
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(member.joined_at)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        {canTransfer ? (
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" size="sm">
                                <Crown className="size-3.5" /> Make owner
                              </Button>
                            }
                            title={`Transfer ownership to ${member.user.display_name}?`}
                            description="The new owner gets full control of the workspace, including billing and deletion. You become an admin. This takes effect immediately."
                            confirmLabel="Transfer ownership"
                            onConfirm={() => transfer.mutateAsync(member.id)}
                          />
                        ) : null}
                        {canRemove ? (
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" size="sm" className="text-red-600">
                                <Trash2 className="size-3.5" /> Remove
                              </Button>
                            }
                            title={`Remove ${member.user.display_name}?`}
                            description="They lose access to this workspace immediately. Their historical actions stay in the audit log."
                            confirmLabel="Remove member"
                            destructive
                            onConfirm={() => removeMember.mutateAsync(member.id)}
                          />
                        ) : null}
                        {!canTransfer && !canRemove ? (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <ShieldCheck className="size-3.5" /> {isOwnerRow ? "Workspace owner" : "No actions"}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTable>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Invitations</h2>
        {invitations.isLoading ? (
          <LoadingState rows={3} />
        ) : invitations.isError ? (
          <ErrorState message={errorMessage(invitations.error)} onRetry={() => invitations.refetch()} />
        ) : invitationRows.length === 0 ? (
          <EmptyState icon={Mail} title="No invitations yet" description="Create an invite above to add someone to this workspace." />
        ) : (
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Invited by</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitationRows.map((invitation) => {
                const accepted = Boolean(invitation.accepted_at);
                const expired = !accepted && new Date(invitation.expires_at).getTime() < Date.now();
                return (
                  <TableRow key={invitation.id}>
                    <TableCell className="text-sm font-medium">{invitation.email}</TableCell>
                    <TableCell className="text-sm">{ROLE_LABELS[invitation.role] ?? invitation.role}</TableCell>
                    <TableCell>
                      <StatusBadge
                        label={accepted ? "Accepted" : expired ? "Expired" : "Pending"}
                        tone={accepted ? "success" : expired ? "neutral" : "warning"}
                      />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(invitation.expires_at)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{invitation.invited_by_name ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        {!accepted ? (
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" size="sm" className="text-red-600">
                                <X className="size-3.5" /> Revoke
                              </Button>
                            }
                            title={`Revoke the invite for ${invitation.email}?`}
                            description="The invite link stops working immediately. You can send a new invitation later."
                            confirmLabel="Revoke invite"
                            destructive
                            onConfirm={() => revoke.mutateAsync(invitation.id)}
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">{formatDate(invitation.accepted_at)}</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTable>
        )}
      </div>
    </div>
  );
}
