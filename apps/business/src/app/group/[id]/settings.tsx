import { useState, type ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Keyboard, Pressable, View } from 'react-native';

import {
  Callout,
  directionalIcon,
  iconSize,
  Sheet,
  Text,
  Toggle,
  useTheme,
  useTabBarClearance,
} from '@waves/ui';

import { withScenicGroup } from '@/components/ScenicScope';
import { GroupPhoto } from '@/components/GroupPhoto';
import { CompanyLogoField } from '@/components/company/CompanyLogoField';
import { AgentAccessSection } from '@/components/company/AgentAccessSection';
import { CompanyRules } from '@/components/company/CompanyRules';
import { useCompanyEntries } from '@/data/companyEntries';
import { removeImage } from '@/lib/storage';
import {
  ListRow,
  RowTile,
  SCENIC_OVERLAP,
  ScenicHeader,
  SectionHeader,
  SegmentedPills,
  StandardCard,
} from '@/components/standard';
import { CompanySettingsTop } from '@/components/company/CompanySettingsTop';
import { syncEngine } from '@/sync';
import { friendlyError } from '@/lib/errors';
import { isLastCompanyOwner, isLastMember } from '@/lib/leaveGroup';
import { groupDeleteWarning } from '@/lib/groupDeleteWarning';
import { normaliseGroupDescription } from '@/lib/groupDescription';
import { pickGroupPhoto, type PickedImage } from '@/lib/image';
import { backend } from '@/lib/backend';
import {
  availableClaimTemplates,
  resolveClaimTemplate,
  type ClaimTemplateId,
} from '@/lib/claim/claimTemplates';
import { logoRefusal } from '@/lib/logoGate';
import { router } from '@/lib/navigation';
import { useToast } from '@/lib/toast';
import { GroupCoverSheet } from '@/components/CoverEmojiPicker';
import { useRemoveDemo } from '@/demo/useRemoveDemo';
import { EditGroupSheetBody } from '@/components/EditGroupSheetBody';
import { normaliseGroupTag } from '@/lib/groupTypeTag';
import { MissingRatesCard } from '@/components/MissingRates';
import { OtherCurrenciesSheetBody } from '@/components/OtherCurrenciesSheetBody';
import { useGroupTripRateStore } from '@/components/TripRates';
import { photoGateParam, photoGateStatus } from '@/lib/groupPhotoGate';
import { canUploadGroupPhoto, removeGroupPhoto, uploadGroupPhoto } from '@/data/api';
import {
  useGroupMuted,
  useSetGroupMute,
  useDeleteGroup,
  useGroup,
  useLeaveGroup,
  LeaveUnsentError,
  useUpdateGroup,
} from '@/data/hooks';
import { GroupNotFound } from '@/components/GroupNotFound';
import { GroupSkeleton } from '@/components/Skeletons';
import { fill, plural, useStrings } from '@/i18n';
import { useViewerId } from '@/lib/auth';
import { useFavorites } from '@/lib/favorites';
import { useDialog } from '@/lib/dialog';
import { groupLabel, isViewer } from '@/data/types';
import { OverflowMenu, type OverflowMenuItem } from '@/components/OverflowMenu';
import { useRowAnchors } from '@/lib/useOverflowAnchor';
import { fetchTwoStepStatus } from '@/lib/useTwoStep';
import { StatusScrollView } from '@/components/standard/StatusScrollView';
import { dateTimeFormat } from '@/lib/dateTimeFormat';

const ARCHIVE_ART = require('../../../../assets/images/archive-group-art.webp') as number;

function GroupSettingsScreen() {
  const theme = useTheme();
  // This screen renders under the persistent bottom nav, so it must pad for the
  // bar, not just the system inset — with the plain inset the last of the exit
  // rows sat behind the bar and could not be reached.
  const clearance = useTabBarClearance();
  const { t, locale } = useStrings();
  const { confirm, notify } = useDialog();
  // Why the group is still here. It sits under the delete row rather than
  // fading, because a refused delete leaves the screen looking exactly as it
  // did and a line that is gone in three seconds is a tap that did nothing.
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = id ?? '';
  const companyView = useCompanyEntries(groupId);
  const tripRateStore = useGroupTripRateStore(groupId);

  // Identity for "which member am I", from the session rather than the profile:
  // the session is on the device at launch, the profile is a fetch that lands
  // later, and in the gap `profile?.id` is undefined — which `isViewer` refuses
  // to match, but only if it is given the right thing to compare. See
  // `lib/auth.useViewerId`.
  const viewerId = useViewerId();

  const { group, members } = useGroup(groupId);
  const myMemberId = (members.data ?? []).find(
    (member) => isViewer(member, viewerId) && !member.left_at,
  )?.id;
  const updateGroup = useUpdateGroup(groupId);
  const removeDemo = useRemoveDemo(() => router.dismissTo('/'));
  const toast = useToast();
  const leaveGroup = useLeaveGroup(groupId, () => router.dismissTo('/'));
  const deleteGroup = useDeleteGroup(groupId, () => router.dismissTo('/'));
  const { isFavorite, toggle: toggleFavorite } = useFavorites();
  const muted = useGroupMuted(groupId);
  const setGroupMute = useSetGroupMute();
  const [exitOpen, setExitOpen] = useState(false);
  // "More settings" expands inline; the Branding tile and the logo badge open the
  // Branding sheet, where the logo lives.
  const [moreOpen, setMoreOpen] = useState(false);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [ratesOpen, setRatesOpen] = useState(false);

  const [name, setName] = useState(group.data?.name ?? '');
  // Seed the name field once the group query resolves (and re-seed if the
  // loaded group changes) — synced in render, the app's idiom for following a
  // value until the user edits it, rather than a setState-in-effect.
  const [seededId, setSeededId] = useState<string | null>(null);
  // The name last handed to the server, so a rename is not sent twice while the
  // group query is still catching up (see `commitName`). Cleared alongside the
  // field whenever a different group is loaded into this screen.
  const [sentName, setSentName] = useState<string | null>(null);
  // The description follows the name exactly: same seeding, same
  // commit-on-blur, same guard against the double trigger. It is the other half
  // of what the group says about itself, so it is edited the same way rather
  // than acquiring a Save button of its own.
  const [description, setDescription] = useState(group.data?.description ?? '');
  // `undefined` is "nothing sent yet", and it has to be distinguishable from
  // the `null` a cleared description normalises to — otherwise the very first
  // clear would compare equal to "nothing sent" and be swallowed, and the
  // description would be unclearable. The name field gets away with a plain
  // null here only because its empty value is '' rather than null.
  const [sentDescription, setSentDescription] = useState<string | null | undefined>(undefined);
  const [tag, setTag] = useState(group.data?.custom_tag ?? '');
  if (group.data && seededId !== group.data.id) {
    setSeededId(group.data.id);
    setName(group.data.name ?? '');
    setSentName(null);
    setDescription(group.data.description ?? '');
    setSentDescription(undefined);
    setTag(group.data.custom_tag ?? '');
  }
  const [status, setStatusText] = useState<string | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const setStatus = (message: string | null): void => {
    setStatusFailed(false);
    setStatusText(message);
  };
  // A failure is drawn in the error tone, never the green one.
  const fail = (message: string): void => {
    setStatusText(message);
    setStatusFailed(true);
  };
  const [uploading, setUploading] = useState(false);
  // Whether the cover sheet is open.
  const [coverOpen, setCoverOpen] = useState(false);

  /**
   * Save the name, if it has actually changed.
   *
   * There used to be a Save button beside the field, which asked for a tap to
   * confirm a change the person had already made and then sat disabled for the
   * rest of the screen's life. Committing on blur and on "done" is the same
   * act with one fewer control. The first guard compares against what the group
   * already carries rather than against emptiness, because clearing the field
   * is a real choice: the group goes back to being named after the people in
   * it, and that is a change worth sending.
   *
   * The second guard is about the two triggers overlapping. Pressing "done"
   * both submits and blurs, so this runs twice in a row, and the second run
   * still sees the old name on `group.data` because the mutation has not come
   * back yet — without `sentName` the same rename would be queued twice.
   */
  // mutate() only reports the latest call, so a sheet that closes with several
  // edits would hide earlier failures; each write awaits its own result.
  const saveEach = (patch: Parameters<typeof updateGroup.mutateAsync>[0], onFail?: () => void) =>
    updateGroup.mutateAsync(patch).then(
      () => setStatus(t.account.saved),
      () => {
        onFail?.();
        fail(t.couldNotSave);
      },
    );

  const commitName = (): void => {
    const next = name.trim();
    // A group must keep a name: an empty field puts the saved one back.
    if (!next) {
      setName(group.data?.name ?? '');
      return;
    }
    if (next === (group.data?.name ?? '') || next === sentName) return;
    setSentName(next);
    saveEach({ name: next || null }, () => setSentName(null));
  };

  /** Save the tag on blur or a chip tap; clearing it writes NULL. */
  const commitTag = (raw: string): void => {
    const next = normaliseGroupTag(raw);
    if (next === (group.data?.custom_tag ?? null)) return;
    saveEach({ custom_tag: next });
  };

  /**
   * Save the description, on the same two triggers and with the same two
   * guards as the name above.
   *
   * The comparison is against the normalised form on both sides, not against
   * the raw field: a description that differs from the stored one only by the
   * whitespace somebody left at the end is not a change, and queueing it would
   * put a mutation on the wire and a "Saved" on the screen for nothing.
   */
  const commitDescription = (): void => {
    const next = normaliseGroupDescription(description);
    if (next === (group.data?.description ?? null) || next === sentDescription) return;
    setSentDescription(next);
    saveEach({ description: next }, () => setSentDescription(undefined));
  };

  // A group photo is a paid feature; the cover emoji is free. The group may
  // carry a photo if anyone in it is paid (or it holds a pass) — a server-side
  // question, since one member cannot read another's subscription.
  const photoGate = useQuery({
    queryKey: ['photoGate', groupId],
    queryFn: () => canUploadGroupPhoto(photoGateParam(groupId)),
    enabled: groupId.length > 0,
  });
  const photoStatus = photoGateStatus(photoGate.data, photoGate.isLoading);

  const changePhoto = async (): Promise<void> => {
    const picked = await pickGroupPhoto();
    if (!picked) return;
    setStatus(null);
    setUploading(true);
    try {
      const old = group.data?.photo_path ?? null;
      const path = await uploadGroupPhoto({
        groupId,
        base64: picked.base64,
        mimeType: picked.mimeType,
      });
      // Each upload has its own name now, so the replaced cover is dropped (best effort).
      if (old && old !== path) await removeImage('group-photos', old).catch(() => undefined);
      await group.refetch();
      setStatus(t.group.photoUpdated);
    } catch (caught) {
      fail(friendlyError(caught, t.couldNotSave, 'groupSettings.changePhoto'));
    } finally {
      setUploading(false);
    }
  };

  // Company logo: admin only. The client asks the server first and never tries an
  // upload it would refuse; the result is an inline message, not a thrown error.
  // The company's claim PDF layout: a direct admin RPC, then the row is read again.
  const saveClaimTemplate = async (template: ClaimTemplateId): Promise<void> => {
    try {
      const { error } = await backend.rpc('waves_company_claim_template_set', {
        p_group_id: groupId,
        p_template: template,
      });
      if (error) throw new Error(error.message);
      await group.refetch();
    } catch (caught) {
      setStatus(friendlyError(caught, t.couldNotSave, 'groupSettings.claimTemplate'));
    }
  };
  const saveLogo = async (picked: PickedImage): Promise<string | null> => {
    try {
      // A company still on its way to the server: the server does not know the
      // caller is its admin yet, so its "no" would read as "only an admin".
      if (await syncEngine.isGroupUnsynced(groupId)) return t.company.logoSyncing;
      if (!(await canUploadGroupPhoto(groupId))) {
        // An owner whose company asks for two-step is refused until this session verifies:
        // say that, not "only an admin". No answer (offline, older server) keeps the old line.
        const status = await fetchTwoStepStatus().catch(() => null);
        return logoRefusal(status, groupId) === 'twoStep'
          ? t.company.logoTwoStep
          : t.company.logoLocked;
      }
      const old = group.data?.photo_path ?? null;
      const path = await uploadGroupPhoto({
        groupId,
        base64: picked.base64,
        mimeType: picked.mimeType,
        kind: 'logo',
      });
      // Each upload has its own name, so the old one is a separate object: drop it (best effort).
      if (old && old !== path) await removeImage('group-photos', old).catch(() => undefined);
      await group.refetch();
      // The logo is the Branding sheet's only job: close it, so "Logo updated" (the
      // page's status line) is read on the page instead of under the sheet's scrim.
      setBrandingOpen(false);
      setStatus(t.company.logoSaved);
      return null;
    } catch (caught) {
      return friendlyError(caught, t.couldNotSave, 'groupSettings.saveLogo');
    }
  };

  /** Returns the error to show beside the logo (it sits in the Branding sheet, over the page's status line). */
  const dropPhoto = async (): Promise<string | null> => {
    setStatus(null);
    try {
      await removeGroupPhoto(groupId, group.data?.photo_path ?? null);
      await group.refetch();
      return null;
    } catch (caught) {
      return friendlyError(caught, t.couldNotSave, 'groupSettings.dropPhoto');
    }
  };

  const [editOpen, setEditOpen] = useState(false);
  /** Saves whatever the edit sheet's fields hold: name, description and tag. */
  const commitPending = (): void => {
    commitName();
    commitDescription();
    commitTag(tag);
  };
  /** Closing commits whatever is still being typed: a Modal does not always blur its fields. */
  const closeEdit = (): void => {
    Keyboard.dismiss();
    commitPending();
    setEditOpen(false);
  };
  // The exit menu opens from two places, the header ⋮ and the "Archive, leave or
  // delete" row at the foot of the page; each measures itself when pressed, so
  // the menu drops from the one tapped, wherever the page has scrolled to.
  const exitMenu = useRowAnchors<'header' | 'row'>();
  const [info, setInfo] = useState<'mute' | null>(null);
  if (group.isLoading) return <GroupSkeleton />;

  if (!group.data) {
    return <GroupNotFound groupId={groupId} />;
  }

  const currency = group.data.default_currency;

  // Deleting a group is an admin power (like changing roles). A non-admin never
  // sees the button; the RPC refuses it regardless (NOT_ADMIN).
  const isAdmin = (members.data ?? []).some(
    (member) => isViewer(member, viewerId) && member.role === 'admin',
  );
  const canChangeCurrency = isAdmin;

  // A business shows its people only to its owners, so to anyone else the
  // roster is just themselves, and "you are the only member" would be false:
  // a business always keeps an owner, and only a non-owner can leave freely.
  const lastMember = !!isAdmin && isLastMember(members.data ?? []);
  const word = {
    actions: t.company.bizActions,
    muteSub: t.company.bizMuteSub,
    archive: t.company.bizArchive,
    archiveQuestion: t.company.bizArchiveQuestion,
    archiveBody: t.company.bizArchiveBody,
    leave: t.company.bizLeave,
    leaveHint: t.company.bizLeaveHint,
    leaveQuestion: t.company.bizLeaveQuestion,
    leaveBody: t.company.bizLeaveBody,
    delete: t.company.bizDelete,
    deleteQuestion: t.company.bizDeleteQuestion,
  };

  const leaveNow = async (): Promise<boolean> => {
    if (!myMemberId || leaveGroup.isPending) return false;
    setStatus(null);
    try {
      await leaveGroup.mutateAsync(myMemberId);
      toast.show(
        fill(t.group.leftToast, { name: groupLabel(group.data, members.data ?? [], viewerId) }),
      );
      return true;
    } catch (caught) {
      const lastOwner = /LAST_OWNER/.test((caught as { message?: string } | null)?.message ?? '');
      fail(
        caught instanceof LeaveUnsentError
          ? t.group.leaveUnsent
          : lastOwner
            ? t.group.leaveLastOwner
            : friendlyError(caught, t.couldNotSave, 'settings.leaveGroup'),
      );
      return false;
    }
  };

  const leave = async (): Promise<void> => {
    // A company's only owner cannot leave its people without an owner; the server refuses it too.
    if (isLastCompanyOwner(members.data ?? [], viewerId)) {
      await notify({ title: word.leaveQuestion, body: t.group.leaveLastOwner });
      return;
    }
    // With a balance the person is asked to settle first, in the illustrated
    // dialog. The server allows leaving regardless, so "Leave anyway" is there.

    await confirm({
      title: word.leaveQuestion,
      body: lastMember ? t.group.leaveLastBody : word.leaveBody,
      confirmLabel: t.group.leave,
      tone: 'danger',
      onConfirm: leaveNow,
    });
  };

  // Archiving puts a group away; it does not throw anything out, and it can be
  // undone from the archive. So it asks in the ordinary voice — no warning mark,
  // no red door — which is the difference the native alert could not draw.
  const archive = async (): Promise<void> => {
    const ok = await confirm({
      title: word.archiveQuestion,
      body: word.archiveBody,
      confirmLabel: t.group.archive,
      confirmIcon: 'file-tray-stacked-outline',
      art: ARCHIVE_ART,
    });
    if (ok) {
      updateGroup.mutate(
        { archived_at: new Date().toISOString() },
        {
          onError: () => toast.show(t.couldNotSave, 'negative'),
          onSuccess: () => {
            router.replace('/');
            // Putting it away is one tap to take back.
            toast.show(
              fill(t.group.archivedToast, {
                name: groupLabel(group.data, members.data ?? [], viewerId),
              }),
              'positive',
              { label: t.common.undo, onPress: () => updateGroup.mutate({ archived_at: null }) },
            );
          },
        },
      );
    }
  };

  // An archived group can now be opened, so this screen has to offer the way
  // back. Before, the only Unarchive in the app was on the archive shelf in
  // settings, because a group there was the one place you could reach it from;
  // arriving here instead — from a balance on the Friends list, say — and being
  // offered "Archive" on a group that is already archived would be a control
  // that does nothing you can see. No confirmation: putting something back is
  // not a decision that wants a second thought, and it stays on the screen so
  // the row simply flips.
  const archived = Boolean(group.data?.archived_at);
  const unarchive = (): void => {
    updateGroup.mutate(
      { archived_at: null },
      { onError: () => toast.show(t.couldNotSave, 'negative') },
    );
  };

  // Deletes the business for everyone, immediately and with no undo.
  const confirmDelete = async (): Promise<void> => {
    const ok = await confirm({
      title: word.deleteQuestion,
      body: groupDeleteWarning({ groupSettled: true, debts: [], locale, text: t.group }).body,
      confirmLabel: t.group.delete,
      tone: 'danger',
    });
    if (!ok || deleteGroup.isPending) return;
    setDeleteError(null);

    deleteGroup.mutate(undefined, {
      onError: (caught) => {
        // The one coded refusal left carries a `code` (set in api.deleteGroup);
        // show its localized line directly. Anything else is unknown and goes
        // through friendlyError, which never echoes raw backend text.
        //
        // Neither a second dialog nor a toast: stacking a dialog on the one just
        // dismissed is how somebody taps through a sentence without reading it,
        // and a toast that fades leaves a screen that looks untouched with no
        // explanation on it. It stays under the row that was refused.
        const code = (caught as { code?: string } | null)?.code;
        setDeleteError(
          code === 'NOT_ADMIN'
            ? t.group.deleteAdminOnly
            : friendlyError(caught, t.misc.tryAgainMoment, 'groupSettings.delete'),
        );
      },
    });
  };

  const memberCount = (members.data ?? []).length;
  // A business shows its roster only to its owners; anyone else's list is just
  // themselves, so a count would read "1 member". They see no count at all.
  const countLabel = !isAdmin ? null : plural(locale, memberCount, t.memberCount);
  const created = new Date(group.data.created_at);
  const createdLabel = Number.isNaN(created.getTime())
    ? null
    : fill(t.group.createdOn, {
        date: dateTimeFormat(locale, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(created),
      });
  const groupName = groupLabel(group.data, members.data ?? [], viewerId);
  const tint = (hex: string): string => `${hex}${theme.scheme === 'dark' ? '38' : '24'}`;

  /** The tinted circle on a row's left, as in the mockup. */
  const chip = (icon: keyof typeof Ionicons.glyphMap, hex: string | null): ReactNode => (
    <RowTile tint={hex ? tint(hex) : theme.color.brandSoft}>
      <Ionicons name={icon} size={iconSize.lg} color={hex ?? theme.color.brand} />
    </RowTile>
  );

  /** The ⓘ beside a title; the explanation opens under the row. */
  const infoDot = (key: 'mute', title: string): ReactNode => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: info === key }}
      accessibilityLabel={t.common.about.replace('{title}', title)}
      hitSlop={8}
      onPress={() => setInfo(info === key ? null : key)}
    >
      <Ionicons
        name={info === key ? 'information-circle' : 'information-circle-outline'}
        size={iconSize.md}
        color={info === key ? theme.color.brand : theme.color.textFaint}
      />
    </Pressable>
  );
  const infoText = (key: 'mute', body: string): ReactNode =>
    info === key ? (
      <Text variant="caption" tone="muted">
        {body}
      </Text>
    ) : null;

  const exitButton = (
    <Pressable
      accessibilityRole="button"
      ref={exitMenu.ref('header')}
      collapsable={false}
      accessibilityLabel={t.group.exitActions}
      hitSlop={10}
      onPress={() => exitMenu.open('header', () => setExitOpen(true))}
    >
      <Ionicons name="ellipsis-vertical" size={iconSize.xl} color={theme.color.text} />
    </Pressable>
  );
  const openBranding = () => setBrandingOpen(true);
  // Company: tiles that go somewhere. Branding only for an admin (the logo card is theirs).
  const companyTiles = [
    {
      key: 'team',
      icon: 'people-outline' as const,
      title: t.company.barTeam,
      subtitle: countLabel ?? undefined,
      onPress: () => router.push(`/group/${groupId}/company-team`),
    },
    {
      key: 'currency',
      icon: 'cash-outline' as const,
      title: t.company.tileCurrency,
      subtitle:
        tripRateStore.rows.length > 0
          ? [currency, ...tripRateStore.rows.map((row) => row.from)].join(', ')
          : fill(t.fx.currencyOnly, { currency }),
      onPress: () => setRatesOpen(true),
    },
    {
      key: 'details',
      icon: 'business-outline' as const,
      title: t.company.tileDetails,
      subtitle: `${t.companyDetails.address}, ${t.companyDetails.phone}`,
      onPress: () => router.push(`/group/${groupId}/company-details`),
    },
    ...(isAdmin
      ? [
          {
            key: 'branding',
            icon: 'image-outline' as const,
            title: t.company.tileBranding,
            subtitle: t.company.tileBrandingHint,
            onPress: openBranding,
          },
        ]
      : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.bg }}>
      {/* A company's photo hero scrolls away with the body; the plain header stays pinned. */}

      <StatusScrollView
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: clearance }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScenicHeader title={t.company.companySettings} action={exitButton} />

        <View
          style={{
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.xl,
            marginTop: -SCENIC_OVERLAP,
          }}
        >
          {/* Changes save as they are made, so a plain "Saved" is not news;
              only other messages (an error, a person added) are shown. */}
          {status && status !== t.account.saved ? (
            <Text
              variant="caption"
              tone={statusFailed ? 'negative' : 'positive'}
              accessibilityRole={statusFailed ? 'alert' : undefined}
            >
              {status}
            </Text>
          ) : null}
          {/* A company deletes from the header menu, and its actions card is
              folded away under "More", so a refused delete is said up here. */}
          {deleteError !== null ? <Callout tone="negative">{deleteError}</Callout> : null}

          {/* One card: the group (cover, name, members, when it began) and, under
              hairlines, everything about how it is set up, each as a circular
              tile, a title, a quiet subtitle and a trailing control. Country is
              what the settle screen's payment rails follow. Settles in is what
              the group counts in; only an admin can choose it, and it stops being
              a control once anything depends on it: either entries counted in it,
              or pinned rates whose stored ratios all convert into it. Trip rates
              can be re-pinned at any time, because a bill keeps the rate it was
              saved with (ADR-003). The last row is whether foreign bills count in
              that currency at their own saved rates (ADR-003 amendment): on for
              new groups; an existing group opts in once every foreign bill has a
              rate. */}
          <CompanySettingsTop
            photoPath={group.data.photo_path}
            busy={uploading}
            name={groupName}
            meta={[countLabel, createdLabel]
              .filter((part): part is string => Boolean(part))
              .map((part) => part.replace(/ /g, ' '))
              .join(' • ')}
            onEditName={() => setEditOpen(true)}
            onLogo={isAdmin ? openBranding : undefined}
            tiles={companyTiles}
          />
          <MissingRatesCard groupId={groupId} />

          {companyView.isAdmin && !companyView.suspended ? (
            <StandardCard>
              <ListRow
                leading={
                  <RowTile tint={theme.color.brandSoft}>
                    <Ionicons name="cloud-upload-outline" size={20} color={theme.color.brand} />
                  </RowTile>
                }
                title={t.companyImport.menuRow}
                subtitle={t.companyImport.menuRowSub}
                subtitleLines={2}
                onPress={() => router.push(`/group/${groupId}/company-import`)}
              />
            </StandardCard>
          ) : null}
          {companyView.isOwner ? (
            <View style={{ gap: theme.spacing.md }}>
              <SectionHeader title={t.company.companyRulesTitle} />
              <CompanyRules groupId={groupId} view={companyView} part="main" />
            </View>
          ) : null}
          <StandardCard style={{ paddingHorizontal: 14, paddingVertical: 8 }}>
            <ListRow
              leading={
                <RowTile tint={theme.color.brandSoft}>
                  <Ionicons name="settings-outline" size={iconSize.lg} color={theme.color.brand} />
                </RowTile>
              }
              title={t.company.moreSettings}
              subtitle={t.company.moreSettingsHint}
              subtitleLines={2}
              trailing={
                <Ionicons
                  name={moreOpen ? 'chevron-up' : directionalIcon('chevron-forward')}
                  size={iconSize.sm}
                  color={theme.color.textFaint}
                />
              }
              onPress={() => setMoreOpen((open) => !open)}
            />
          </StandardCard>
          {moreOpen && companyView.isOwner ? (
            <>
              <CompanyRules groupId={groupId} view={companyView} part="more" />
              <AgentAccessSection groupId={groupId} />
            </>
          ) : null}

          {/* A company's people live in People (company bar), not here. */}

          {moreOpen ? (
            <View style={{ gap: theme.spacing.md }}>
              <SectionHeader title={word.actions} />
              <StandardCard>
                {/* Mute is this person's own switch, not the business's: pushes stop
                    reaching them, the inbox keeps everything, and nobody is told. */}
                <ListRow
                  leading={chip('notifications-outline', null)}
                  title={t.group.muteNotifications}
                  subtitle={word.muteSub}
                  subtitleLines={2}
                  titleAccessory={infoDot('mute', t.group.muteNotifications)}
                  footer={infoText('mute', t.group.muteNotificationsBody)}
                  trailing={
                    <Toggle
                      value={muted}
                      onValueChange={(value) =>
                        setGroupMute.mutate(
                          { groupId, muted: value },
                          { onError: () => toast.show(t.couldNotSave, 'negative') },
                        )
                      }
                      accessibilityLabel={t.group.muteNotifications}
                    />
                  }
                  divider
                />
                {group.data?.isDemo ? (
                  // The demo group has exactly one way out — archiving and leaving
                  // both assume a real membership and a real server row, neither
                  // of which this group has.
                  <ListRow
                    leading={chip('flask-outline', theme.color.negative)}
                    title={t.demo.removeAction}
                    subtitle={t.demo.removeHint}
                    destructive
                    onPress={() => void removeDemo()}
                  />
                ) : (
                  <>
                    <ListRow
                      leading={chip(
                        isFavorite(groupId) ? 'star' : 'star-outline',
                        theme.color.warning,
                      )}
                      title={t.clone.favoriteTitle}
                      subtitle={t.clone.favoriteHintBusiness}
                      subtitleLines={2}
                      divider
                      trailing={
                        <Toggle
                          value={isFavorite(groupId)}
                          onValueChange={() => toggleFavorite(groupId)}
                          accessibilityLabel={t.clone.favoriteTitle}
                        />
                      }
                    />
                    {/* Archive, leave and delete are rare and final, so they share
                      one row that opens a menu, dropped from the row itself,
                      instead of taking three. */}
                    <View ref={exitMenu.ref('row')} collapsable={false}>
                      <ListRow
                        leading={chip('exit-outline', theme.color.negative)}
                        // A member can only leave (archive and delete are an admin's), so
                        // the row says that and leaves at once, rather than promising a
                        // menu of three that holds one.
                        title={isAdmin ? t.group.exitActions : word.leave}
                        subtitle={isAdmin ? t.group.exitActionsHint : word.leaveHint}
                        onPress={() =>
                          isAdmin ? exitMenu.open('row', () => setExitOpen(true)) : void leave()
                        }
                      />
                    </View>
                  </>
                )}
              </StandardCard>
              {/* Why the group is still here, under the card rather than fading: a
                refused delete leaves the screen looking exactly as it did. The
                unsettled warning lives in the confirm dialog itself. */}
            </View>
          ) : null}
        </View>
      </StatusScrollView>

      {isAdmin ? (
        <Sheet
          visible={brandingOpen}
          onClose={() => setBrandingOpen(false)}
          title={t.company.tileBranding}
          closeLabel={t.common.close}
        >
          <CompanyLogoField
            photoPath={group.data.photo_path}
            busy={uploading}
            onImage={saveLogo}
            onRemove={dropPhoto}
            errorAction={{
              forError: t.company.logoTwoStep,
              label: t.company.logoTwoStepVerify,
              onPress: () => {
                setBrandingOpen(false);
                router.push('/settings/two-step');
              },
            }}
          />
          <Text variant="body" style={{ fontWeight: '700', marginTop: theme.spacing.lg }}>
            {t.claim.companyTemplate}
          </Text>
          <Text variant="caption" tone="muted" style={{ marginBottom: theme.spacing.sm }}>
            {t.claim.companyTemplateHint}
          </Text>
          <SegmentedPills
            options={availableClaimTemplates().map((id) => ({
              value: id,
              label:
                id === 'classic'
                  ? t.claim.templateClassic
                  : id === 'compact'
                    ? t.claim.templateCompact
                    : t.claim.templateModern,
            }))}
            value={resolveClaimTemplate({ companyDefault: group.data.company_claim_template })}
            onChange={(next) => void saveClaimTemplate(next)}
          />
        </Sheet>
      ) : null}
      <Sheet
        visible={ratesOpen}
        onClose={() => setRatesOpen(false)}
        closeLabel={t.common.close}
        style={{ maxHeight: '90%' }}
      >
        <OtherCurrenciesSheetBody
          store={tripRateStore}
          groupCurrency={currency}
          canEdit={isAdmin}
          forTrip={false}
          onClose={() => setRatesOpen(false)}
          currencyLocked={!canChangeCurrency}
          onChangeCurrency={(default_currency) =>
            updateGroup.mutate(
              { default_currency },
              { onSuccess: () => setStatus(t.account.saved), onError: () => fail(t.couldNotSave) },
            )
          }
        />
      </Sheet>

      <OverflowMenu
        visible={exitOpen}
        onClose={() => setExitOpen(false)}
        anchor={exitMenu.anchor}
        items={[
          // Archiving is the group's, so only an admin is offered it.
          ...(isAdmin
            ? [
                {
                  icon: 'archive-outline',
                  label: archived ? t.group.unarchive : word.archive,
                  subtitle: archived ? t.group.unarchiveHint : t.group.archiveHintShort,
                  onPress: () => {
                    if (archived) unarchive();
                    else void archive();
                  },
                } as OverflowMenuItem,
              ]
            : []),
          {
            icon: 'person-remove-outline',
            label: word.leave,
            subtitle: word.leaveHint,
            tone: 'danger',
            onPress: () => void leave(),
          },
          ...(isAdmin
            ? [
                {
                  icon: 'trash-outline' as const,
                  label: word.delete,
                  subtitle: t.group.deleteHintShort,
                  tone: 'danger' as const,
                  disabled: deleteGroup.isPending,
                  onPress: () => void confirmDelete(),
                },
              ]
            : []),
        ]}
      />

      {/* One sheet for the cover: icon and colour, or a photo. */}
      <GroupCoverSheet
        visible={coverOpen}
        onClose={() => setCoverOpen(false)}
        value={group.data.cover_emoji}
        color={group.data.cover_color ?? null}
        name={groupName}
        onColorChange={(cover_color) =>
          updateGroup.mutate(
            { cover_color },
            { onSuccess: () => setStatus(t.account.saved), onError: () => fail(t.couldNotSave) },
          )
        }
        // Says "Saved" like every other setting on this screen. The mark is
        // drawn, so a changed cover has no words of its own to confirm it.
        onChange={(emoji) =>
          updateGroup.mutate(
            { cover_emoji: emoji },
            { onSuccess: () => setStatus(t.account.saved), onError: () => fail(t.couldNotSave) },
          )
        }
        hasPhoto={Boolean(group.data.photo_path)}
        photoStatus={photoStatus}
        onPickPhoto={() => void changePhoto()}
        onRemovePhoto={() => void dropPhoto().then((message) => message && setStatus(message))}
        onUpgrade={() => router.push('/settings/upgrade')}
      />

      {/* Everything that used to be laid out down this page and is not in the
          mockup: name, description, kind and tag, then the group's details —
          country, currency, trip rates, trip dates. One scrolling sheet, opened
          by the pencil. */}
      <Sheet
        visible={editOpen}
        onClose={closeEdit}
        closeLabel={t.common.close}
        style={{ maxHeight: '90%' }}
      >
        {/* Mounted only while open. Name and description save on blur, on
            "done", on Done and on every way of closing, so the subtitle's
            "Changes save automatically" is true. An empty name is never saved. */}
        {editOpen ? (
          <EditGroupSheetBody
            business={true}
            cover={
              <GroupPhoto
                photoPath={group.data.photo_path}
                emoji={group.data.cover_emoji}
                color={group.data.cover_color}
                size={88}
                busy={uploading}
              />
            }
            onCoverPress={() => {
              // One modal at a time: save and close this sheet, then pick.
              closeEdit();
              setCoverOpen(true);
            }}
            name={name}
            onNameChange={setName}
            onNameCommit={commitName}
            description={description}
            onDescriptionChange={setDescription}
            onDescriptionCommit={commitDescription}
            onDone={closeEdit}
            onClose={closeEdit}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

export default withScenicGroup(GroupSettingsScreen);
