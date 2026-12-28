import { useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { isValidVpa } from '@waves/core';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  iconSize,
  Row,
  Screen,
  Text,
  useTheme,
} from '@waves/ui';

import { withScenicGroup } from '@/components/ScenicScope';
import { EditTextSheet } from '@/components/EditTextSheet';
import { LinkMemberSheet } from '@/components/LinkMemberSheet';
import { OverflowMenu } from '@/components/OverflowMenu';
import { useOverflowAnchor } from '@/lib/useOverflowAnchor';
import { PlainHeader } from '@/components/standard';
import { LargeTitle, useCollapsingTitle } from '@/components/standard/CollapsingTitle';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { SettingsSection, type SettingsRow } from '@/components/SettingsSection';
import {
  useCancelMemberLink,
  useClaimMemberAsMe,
  useGroup,
  useGroupMemberLinks,
  useGroupInvites,
  useRemoveMember,
  useRequestMemberLink,
  useSetMemberRole,
  useUpdateMember,
} from '@/data/hooks';
import { inviteLabel, inviteStatusByMember } from '@/lib/groupInvite';
import { useSync } from '@/sync';
import { friendlyError } from '@/lib/errors';
import { useCompanyVendors } from '@/data/companyVendors';
import { useBlockedUsers } from '@/data/blocked';
import { displayName, groupLabel, isBlockedMember, isGhost, isViewer } from '@/data/types';
import { deviceSupportsUpi, fill, useStrings } from '@/i18n';
import { useAuth, useViewerId } from '@/lib/auth';
import { useBottomClearance } from '@/lib/clearance';
import {
  companyRoleActions,
  companyRoleLabel,
  roleRefusal,
  type RoleTarget,
} from '@/lib/companyRoles';
import { linkReasonText, type LinkPerson } from '@/lib/linkMember';
import { canRetryRefusedAdd, memberSaveState, refusedAddText } from '@/lib/memberSaveState';
import { router } from '@/lib/navigation';
import { useToast } from '@/lib/toast';
import { useDialog } from '@/lib/dialog';

/** The crown's gold — there is no theme token for it, and it has to read as
 *  gold on both the light and dark palettes, the one thing a theme colour
 *  would not promise. */
const CROWN_GOLD = '#E3A008';

/** The small gold crown on an admin's avatar — the one glyph this app has no
 *  other use for, so it carries no theme token of its own. */
function AdminCrown({ avatarSize }: { avatarSize: number }) {
  const theme = useTheme();
  const size = Math.round(avatarSize * 0.44);
  return (
    <View
      style={{
        position: 'absolute',
        top: -4,
        right: -4,
        width: size,
        height: size,
        borderRadius: size,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.color.surface,
        borderWidth: 1.5,
        borderColor: theme.color.surface,
        ...theme.shadow.soft,
      }}
    >
      <MaterialCommunityIcons name="crown" size={Math.round(size * 0.6)} color={CROWN_GOLD} />
    </View>
  );
}

function MemberScreen() {
  const theme = useTheme();
  const clearance = useBottomClearance();
  const { t } = useStrings();
  const upi = deviceSupportsUpi();
  const { confirm } = useDialog();
  const { id, memberId, link, focus } = useLocalSearchParams<{
    id: string;
    memberId: string;
    /** `1` when Friends sent the viewer here to link this placeholder. */
    link?: string;
    /** `link`: Members sent the viewer here to link this placeholder; scroll to the action. */
    focus?: string;
  }>();
  const groupId = id ?? '';
  const { profile } = useAuth();
  // Identity for "which member am I", from the session rather than the profile:
  // the session is on the device at launch, the profile is a fetch that lands
  // later, and in the gap `profile?.id` is undefined — which `isViewer` refuses
  // to match, but only if it is given the right thing to compare. See
  // `lib/auth.useViewerId`.
  const viewerId = useViewerId();

  const { group, members, everyone } = useGroup(groupId);
  const { vendors } = useCompanyVendors(groupId);
  const updateMember = useUpdateMember(groupId);
  const setRole = useSetMemberRole(groupId);
  const toast = useToast();
  const removeFromGroup = useRemoveMember(groupId);
  const [removing, setRemoving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuAnchor = useOverflowAnchor();
  const claimAsMe = useClaimMemberAsMe(groupId);
  // "Link to a Waves user": what this group's admins have asked and are still
  // waiting on (empty for everybody else), and the three ways to act on it.
  const links = useGroupMemberLinks(groupId);
  const inviteStates = inviteStatusByMember(useGroupInvites(groupId).data);
  const requestLink = useRequestMemberLink(groupId);
  const cancelLink = useCancelMemberLink(groupId);
  const { blockedIds, block, unblock } = useBlockedUsers();
  const { retry: retryQueued, discard: discardQueued } = useSync();

  const member = everyone.data?.find((row) => row.id === memberId);
  const isMe = member ? isViewer(member, viewerId) : false;
  const myRow = members.data?.find((row) => isViewer(row, viewerId));
  const iAmAdmin = myRow?.role === 'admin';

  const [name, setName] = useState(member?.ghost_name ?? '');
  const [vpa, setVpa] = useState(member?.vpa ?? '');
  const [status, setStatus] = useState<string | null>(null);
  /** What came of "this is me", in its own line: it can be good news. */
  const [claimNote, setClaimNote] = useState<{ text: string; ok: boolean } | null>(null);
  /** Which editable row has its sheet open, or null. */
  const [editing, setEditing] = useState<'name' | 'vpa' | null>(null);
  /** The "Who is Renny?" sheet. */
  const [linking, setLinking] = useState(false);
  /** Whether the sheet was opened for Friends already: once per visit. */
  const [autoLinked, setAutoLinked] = useState(false);
  /** What came of linking, in its own line: it can be good news. */
  const [linkNote, setLinkNote] = useState<{ text: string; ok: boolean } | null>(null);

  // Seed the editors from the member the moment the query resolves, and again
  // if the row identity changes — synced in render (the app's idiom for
  // "follow a value until touched"), not in an effect, so it never triggers a
  // cascading-render lint or a frame of empty fields.
  const [seededId, setSeededId] = useState<string | null>(null);

  const [collapseRef, collapse] = useCollapsingTitle();
  const scrolledToLink = useRef(false);
  if (member && seededId !== member.id) {
    setSeededId(member.id);
    setName(member.ghost_name ?? '');
    setVpa(member.vpa ?? '');
  }

  if (!member) {
    return (
      <Screen>
        <EmptyState title={t.people.memberNotFound} body={t.people.memberNotFoundBody} />
      </Screen>
    );
  }

  const ghost = isGhost(member);
  // Only on the server can anybody act on this person: a row drawn from a
  // queued add (on its way, or refused) has nothing there for the claim, link,
  // role or remove calls to find, and the server's one NOT_ALLOWED answer for
  // "no such member" would read as "only an admin can do this".
  const saveState = memberSaveState(member);
  const blocked = isBlockedMember(member, blockedIds);
  // A blocked person wears the ghost look and the ghost name here too — the one
  // exception is the block card below, which needs their real name to name the
  // action. Blocking is display-only; it never touches the balance shown here.
  const shownName = displayName(member, viewerId, blockedIds, t.misc.someone);
  const vendorName = vendors.find((v) => v.memberId === member.id)?.name;
  const realName =
    member.role === 'vendor'
      ? (vendorName ?? t.companyVendors.vendorTitle)
      : (member.profile?.display_name ?? member.ghost_name ?? t.misc.someone);

  const confirmBlock = async (): Promise<void> => {
    if (!member.profile_id) return;
    const profileId = member.profile_id;
    const ok = await confirm({
      title: fill(t.blocked.confirmTitle, { name: realName }),
      body: t.blocked.confirmBody,
      confirmLabel: t.blocked.action,
      tone: 'danger',
    });
    if (ok) {
      block({ id: profileId, name: realName, avatarUrl: member.profile?.avatar_url ?? null });
    }
  };
  /**
   * "This is me": the placeholder somebody added for you, taken from inside
   * the group. Asked and answered in plain words, because approving moves
   * every expense filed under that name.
   */
  const sayThisIsMe = async (): Promise<void> => {
    const placeholder = member.ghost_name ?? t.misc.someone;
    const ok = await confirm({
      title: fill(t.claims.thisIsMeConfirmTitle, { name: placeholder }),
      body: fill(iAmAdmin ? t.claims.thisIsMeConfirmBodyAdmin : t.claims.thisIsMeConfirmBody, {
        name: placeholder,
      }),
      confirmLabel: t.claims.thisIsMe,
    });
    if (!ok) return;
    setClaimNote(null);
    claimAsMe.mutate(member.id, {
      onSuccess: (verdict) => {
        if (verdict.ok) {
          setClaimNote({
            ok: true,
            text:
              verdict.status === 'approved'
                ? fill(t.claims.thisIsMeDone, { name: placeholder })
                : t.claims.thisIsMeAsked,
          });
          return;
        }
        setClaimNote({
          ok: false,
          text:
            verdict.reason === 'HAS_HISTORY'
              ? t.claims.youHaveHistory
              : verdict.reason === 'ALREADY_CLAIMED' || verdict.reason === 'NOT_CLAIMABLE'
                ? t.claims.placeTaken
                : t.claims.thisIsMeFailed,
        });
      },
      onError: (caught) =>
        setClaimNote({
          ok: false,
          text: friendlyError(caught, t.claims.thisIsMeFailed, 'member.thisIsMe'),
        }),
    });
  };

  /** The ask waiting on this placeholder, if an admin has made one. */
  const pendingLink = links.data?.find((ask) => ask.member_id === member.id) ?? null;
  const placeholderName = member.ghost_name ?? t.misc.someone;

  // Sent from Friends with "Link to a Waves user" already chosen: open the
  // sheet once the asks are known (synced in render, the app's idiom). With an
  // ask waiting, the row below says so instead.
  if (link === '1' && !autoLinked && ghost && iAmAdmin && !member.left_at && links.isSuccess) {
    setAutoLinked(true);
    if (!pendingLink) setLinking(true);
  }

  /**
   * Ask the person. Nothing attaches to anybody's
   * account until they say yes — their history is theirs to agree to.
   */
  const confirmAsk = async (person: LinkPerson): Promise<void> => {
    const ok = await confirm({
      title: fill(t.link.askConfirmTitle, { who: person.name }),
      body: fill(t.link.askConfirmBody, {
        me: profile?.display_name ?? t.misc.someone,
        name: placeholderName,
        group: groupTitle,
      }),
      confirmLabel: t.link.askAction,
    });
    if (!ok) return;
    setLinkNote(null);
    requestLink.mutate(
      { memberId: member.id, targetProfileId: person.profileId },
      {
        onSuccess: (verdict) => {
          if (verdict.ok) {
            setLinkNote({ ok: true, text: fill(t.link.askSent, { who: person.name }) });
            return;
          }
          setLinkNote({
            ok: false,
            text: linkReasonText(verdict.reason, t, { viewerIsAdmin: iAmAdmin }),
          });
        },
        onError: (caught) =>
          setLinkNote({ ok: false, text: friendlyError(caught, t.link.failed, 'member.link') }),
      },
    );
  };

  const pickPerson = (person: LinkPerson): void => {
    setLinking(false);
    void confirmAsk(person);
  };

  const confirmCancelAsk = async (): Promise<void> => {
    if (!pendingLink) return;
    const who = pendingLink.target_name ?? t.misc.someone;
    const ok = await confirm({
      title: fill(t.link.waiting, { who }),
      body: t.link.waitingHint,
      confirmLabel: t.link.cancelAsk,
      tone: 'danger',
    });
    if (!ok) return;
    cancelLink.mutate(pendingLink.id, {
      onError: (caught) =>
        setLinkNote({ ok: false, text: friendlyError(caught, t.link.failed, 'member.linkCancel') }),
    });
  };

  const confirmRemove = async (): Promise<void> => {
    // One dialog / removal at a time: covers the dialog and the mutation.
    if (removing) return;
    setRemoving(true);
    await confirm({
      title: fill(t.people.removeConfirmTitle, { name: realName }),
      body: t.people.removeConfirmBodyCompany,
      confirmLabel: t.people.removeFromGroup,
      tone: 'danger',
      onConfirm: async () => {
        setStatus(null);
        try {
          await removeFromGroup.mutateAsync(member.id);
          toast.show(fill(t.people.removedToast, { name: realName }));
          router.back();
          return true;
        } catch (caught) {
          setStatus(friendlyError(caught, t.couldNotSave, 'member.remove'));
          return false;
        }
      },
    });
    setRemoving(false);
  };

  /**
   * Promote, demote, block, unblock — whichever of them apply to this person.
   *
   * Built as a list so the section can be omitted entirely when none apply,
   * rather than drawing a heading over nothing. That is the case for yourself,
   * and for a ghost seen by a non-admin.
   */
  const roleError = (caught: unknown): string =>
    roleRefusal(caught, {
      lastOwner: t.people.roleRefusedLastOwner,
      vendor: t.people.roleRefusedVendor,
      guest: t.people.roleRefusedGuest,
    }) ?? friendlyError(caught, t.couldNotSave, 'member.setRole');
  const roleLabel = companyRoleLabel(member.role, {
    owner: t.company.departmentOwner,
    manager: t.company.manager,
    employee: t.company.roleEmployee,
    vendor: t.company.vendor,
  });
  /** One owner action on a company member: make them owner, manager or employee, after a confirm. */
  const companyRoleRow = (target: RoleTarget): SettingsRow => {
    const copy =
      target === 'admin'
        ? [t.people.companyMakeOwner, t.people.companyMakeOwnerTitle, t.people.companyMakeOwnerBody]
        : target === 'manager'
          ? [
              t.people.companyMakeManager,
              t.people.companyMakeManagerTitle,
              t.people.companyMakeManagerBody,
            ]
          : [
              t.people.companyMakeEmployee,
              t.people.companyMakeEmployeeTitle,
              t.people.companyMakeEmployeeBody,
            ];
    const [label, title, body] = copy as [string, string, string];
    return {
      icon:
        target === 'admin'
          ? 'shield-checkmark-outline'
          : target === 'manager'
            ? 'people-outline'
            : 'person-outline',
      label,
      hint: fill(t.people.currentRole, { role: roleLabel }),
      onPress: setRole.isPending
        ? undefined
        : async () => {
            const ok = await confirm({
              title: fill(title, { name: shownName }),
              body,
              confirmLabel: label,
            });
            if (!ok) return;
            setRole.mutate(
              { memberId: member.id, role: target },
              {
                onSuccess: () => setStatus(t.account.saved),
                onError: (caught) => setStatus(roleError(caught)),
              },
            );
          },
    };
  };
  const serverRows: SettingsRow[] = [
    // Anybody in the group can say a placeholder is them; the server decides
    // whether an admin has to confirm it.
    ...(ghost && myRow
      ? [
          {
            icon: 'person-circle-outline' as const,
            label: t.claims.thisIsMe,
            hint: fill(t.claims.thisIsMeHint, { name: member.ghost_name ?? t.misc.someone }),
            onPress: claimAsMe.isPending ? undefined : () => void sayThisIsMe(),
          },
        ]
      : []),
    // An admin says who a placeholder really is: it asks that person.
    // While an ask waits, the row says so, and a tap takes it back.
    ...(ghost && iAmAdmin && !member.left_at
      ? [
          pendingLink
            ? {
                icon: 'hourglass-outline' as const,
                label: fill(t.link.waiting, { who: pendingLink.target_name ?? t.misc.someone }),
                hint: t.link.waitingHint,
                onPress: cancelLink.isPending ? undefined : () => void confirmCancelAsk(),
              }
            : {
                icon: 'link-outline' as const,
                label: t.link.row,
                hint: fill(t.link.rowHint, { name: placeholderName }),
                onPress: requestLink.isPending ? undefined : () => setLinking(true),
              },
        ]
      : []),
    // A company has three roles an owner hands out (owner, manager, employee); a vendor login has none.
    ...companyRoleActions({
      viewerIsOwner: iAmAdmin,
      isMe,
      hasAccount: !ghost,
      left: Boolean(member.left_at),
      role: member.role,
    }).map((target) => companyRoleRow(target)),
    // A guest (not on Waves) cannot hold a role, so the option is not drawn.

    ...(iAmAdmin && !isMe && !member.left_at
      ? [
          {
            icon: 'person-remove-outline' as const,
            label: t.people.removeFromGroup,
            hint: t.people.removeFromGroupHint,
            destructive: true,
            onPress: removing || removeFromGroup.isPending ? undefined : () => void confirmRemove(),
          },
        ]
      : []),
    ...(!isMe && !ghost && member.profile_id
      ? [
          {
            icon: (blocked ? 'eye-outline' : 'ban-outline') as 'eye-outline' | 'ban-outline',
            label: blocked ? t.blocked.unblock : t.blocked.action,
            hint: t.blocked.note,
            destructive: !blocked,
            onPress: blocked ? () => unblock(member.profile_id!) : () => void confirmBlock(),
          },
        ]
      : []),
  ];

  // Not on the server: no server action is offered, the note below says why.
  const manageRows: SettingsRow[] = saveState === 'saved' ? serverRows : [];

  /**
   * Let a refused add go. Nothing reached the server, so this only drops the
   * queued add (and the row drawn from it) from this phone, after one ask.
   */
  const removeRefused = async (): Promise<void> => {
    const queued = member.queued_mutation_id;
    if (!queued) return;
    const ok = await confirm({
      title: fill(t.people.memberRefusedRemoveTitle, { name: realName }),
      body: t.people.memberRefusedRemoveBody,
      confirmLabel: t.people.memberRefusedRemove,
      tone: 'danger',
    });
    if (!ok) return;
    await discardQueued(queued);
    router.back();
  };

  const save = (patch: { ghost_name?: string; vpa?: string | null }): void => {
    setStatus(null);
    updateMember.mutate(
      { memberId: member.id, patch },
      {
        onSuccess: () => setStatus(t.account.saved),
        onError: (caught) => setStatus(friendlyError(caught, t.couldNotSave, 'member.save')),
      },
    );
  };

  // The header: the group's own name and roster, not this member's — "whose
  // group this member belongs to" rather than "who this member is", which the
  // person card right under it already says. `groupLabel` with no group row
  // (just the members) is the plain "You, X and Y" sentence; with the group
  // row it is that sentence only for an unnamed group, else the group's name.
  const groupTitle = group.data?.name?.trim() || groupLabel(group.data, members.data, viewerId);
  const membersSummary = groupLabel(undefined, members.data, viewerId);
  // The person card's identity block — avatar, name, admin crown and badges —
  // built once.
  const identity = (
    <>
      <View>
        <ProfileAvatar
          name={shownName}
          avatarUrl={ghost || blocked ? null : (member.profile?.avatar_url ?? null)}
          size={44}
        />
        {member.role === 'admin' ? <AdminCrown avatarSize={44} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Row style={{ alignItems: 'center', gap: theme.spacing.xs }}>
          <Text variant="subheading" numberOfLines={1} style={{ flexShrink: 1 }}>
            {shownName}
          </Text>
        </Row>
        <Row style={{ gap: theme.spacing.xs, flexWrap: 'wrap' }}>
          {saveState === 'refused' ? (
            <Badge label={t.people.memberRefused} />
          ) : saveState === 'pending' && !isMe ? (
            <Badge label={t.people.memberNotSaved} />
          ) : ghost ? (
            <Badge label={inviteLabel(inviteStates.get(member.id), t) ?? t.notJoinedYet} />
          ) : null}
          {blocked ? <Badge label={t.blocked.badge} /> : null}
          {ghost ? null : (
            <Badge label={roleLabel} tone={member.role === 'admin' ? 'brand' : undefined} />
          )}
          {isMe ? <Badge label={t.people.you} tone="positive" /> : null}
        </Row>
      </View>
    </>
  );
  const identityBlock = (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
      }}
    >
      {identity}
    </View>
  );

  return (
    // No top edge: PlainHeader's HeaderBar already pads itself by the status-bar inset, so
    // the default ['top'] here doubled it and left an empty band above the header.
    <Screen edges={[]}>
      <OverflowMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        anchor={menuAnchor.anchor}
        items={[
          {
            icon: 'settings-outline',
            label: t.group.settings,
            route: `/group/${groupId}/settings`,
          },
        ]}
      />
      <PlainHeader
        title={groupTitle}
        subtitle={membersSummary}
        collapse={collapse}
        trailing={
          <IconButton
            label={t.group.more}
            buttonRef={menuAnchor.ref}
            onPress={() => menuAnchor.open(() => setMenuOpen(true))}
          >
            <Ionicons name="ellipsis-vertical" size={iconSize.lg} color={theme.color.text} />
          </IconButton>
        }
      />

      <ScrollView
        ref={collapseRef}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.xs,
          paddingBottom: clearance,
          gap: 10,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LargeTitle collapse={collapse} title={groupTitle} subtitle={membersSummary} />
        {/* The person card: who they are and their role. */}
        <Card style={{ padding: theme.spacing.md }}>
          <Row style={{ alignItems: 'center' }}>{identityBlock}</Row>
        </Card>

        <Button
          label={t.people.shareGroup}
          variant="secondary"
          icon={<Ionicons name="qr-code-outline" size={iconSize.md} color={theme.color.brand} />}
          onPress={() => router.push(`/group/${groupId}/invite`)}
        />

        {/* The two editable facts, as rows that open a sheet — the same pattern
            the account screen uses, so a field is one line until somebody wants
            to change it. A ghost's name is editable by anyone in the group; the
            UPI override is yours alone. */}

        {ghost || isMe ? (
          <SettingsSection
            rows={[
              ...(ghost
                ? [
                    {
                      icon: 'person-outline' as const,
                      label: t.people.memberName,
                      hint: t.people.ghostNote,
                      value: name.trim() || t.misc.someone,
                      valueMuted: !name.trim(),
                      onPress: () => setEditing('name'),
                    },
                  ]
                : []),
              ...(isMe
                ? [
                    {
                      icon: 'wallet-outline' as const,
                      label: upi ? t.people.upiForGroup : t.people.payForGroup,
                      hint: upi ? t.people.upiForGroupNote : t.people.payForGroupNote,
                      value: vpa.trim() || (profile?.default_vpa ?? (upi ? 'you@bank' : '')),
                      valueMuted: !vpa.trim(),
                      onPress: () => setEditing('vpa'),
                    },
                  ]
                : []),
            ]}
          />
        ) : null}

        {/* A person this phone added who is not on the server: why nothing
            can be done to them yet, and for a refused add, the two ways out. */}
        {saveState !== 'saved' && !isMe ? (
          <Card style={{ padding: theme.spacing.md, gap: theme.spacing.sm }}>
            <Text variant="subheading">
              {saveState === 'refused' ? t.people.memberRefused : t.people.memberNotSaved}
            </Text>
            <Text variant="caption" tone="muted">
              {member.refused ? refusedAddText(member.refused, t) : t.people.memberNotSavedBody}
            </Text>
            {member.refused && member.queued_mutation_id ? (
              <Row style={{ gap: theme.spacing.sm, flexWrap: 'wrap' }}>
                {canRetryRefusedAdd(member.refused) ? (
                  <Button
                    label={t.people.memberRefusedRetry}
                    variant="secondary"
                    onPress={() => void retryQueued(member.queued_mutation_id!)}
                  />
                ) : null}
                <Button
                  label={t.people.memberRefusedRemove}
                  variant="danger"
                  onPress={() => void removeRefused()}
                />
              </Row>
            ) : null}
          </Card>
        ) : null}

        {/* Managing this person: one section of rows rather than a card each.

            These were two cards, each a caption over a button over a note, at
            two different weights — a soft lavender "Make admin" and a red
            "Block" — for two things that are both just controls. GoPay files
            exactly this under one "More action" heading of icon rows, and the
            note each one carried becomes the row's second line, which is where
            a sentence explaining a control belongs.

            An admin can promote or demote anyone but themselves. A ghost shows
            the row disabled with the reason rather than hiding it, so the
            capability stays discoverable — the server enforces the rule either
            way (GHOST_CANNOT_ADMIN, and the last admin cannot be demoted).
            Blocking is display-only. */}
        {manageRows.length > 0 ? (
          <View
            onLayout={(event) => {
              if (focus !== 'link' || scrolledToLink.current) return;
              scrolledToLink.current = true;
              collapseRef.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: false });
            }}
          >
            <SettingsSection title={t.people.manageTitle} rows={manageRows} lines={2} />
          </View>
        ) : null}

        {claimNote ? (
          <Text variant="caption" tone={claimNote.ok ? 'positive' : 'negative'}>
            {claimNote.text}
          </Text>
        ) : null}

        {linkNote ? (
          <Text variant="caption" tone={linkNote.ok ? 'positive' : 'negative'}>
            {linkNote.text}
          </Text>
        ) : null}

        {status ? (
          <Text variant="caption" tone={status === t.account.saved ? 'positive' : 'negative'}>
            {status}
          </Text>
        ) : null}
      </ScrollView>

      {/* "Who is Renny?" — picks a person; what the pick means is decided
          above (`pickPerson`). */}
      {ghost ? (
        <LinkMemberSheet
          visible={linking}
          groupId={groupId}
          placeholderName={placeholderName}
          inGroup={[]}
          onPick={pickPerson}
          onClose={() => setLinking(false)}
        />
      ) : null}

      {/* The editors, over the list rather than inside it — see the account
          screen for why a row beats a field with a Save button beside it. */}
      <EditTextSheet
        visible={editing === 'name'}
        title={t.people.memberName}
        hint={t.people.ghostNote}
        value={name}
        saving={updateMember.isPending}
        onSave={(next) => {
          setName(next);
          save({ ghost_name: next });
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
      <EditTextSheet
        visible={editing === 'vpa'}
        title={upi ? t.people.upiForGroup : t.people.payForGroup}
        hint={upi ? t.people.upiForGroupNote : t.people.payForGroupNote}
        value={vpa}
        placeholder={profile?.default_vpa ?? (upi ? 'you@bank' : '')}
        autoCapitalize="none"
        saving={updateMember.isPending}
        onSave={(next) => {
          // An empty field clears the override rather than storing a blank —
          // and an unparseable handle is refused here, since the sheet is the
          // only door and the ledger should never hold one.
          if (upi && next.trim() !== '' && !isValidVpa(next.trim())) {
            setStatus(t.people.upiInvalid);
            return;
          }
          setVpa(next);
          save({ vpa: next.trim() === '' ? null : next.trim() });
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
    </Screen>
  );
}

export default withScenicGroup(MemberScreen);
