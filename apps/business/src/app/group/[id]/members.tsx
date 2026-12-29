import { useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { Badge, Button, Callout, Card, Row, Screen, Text, useTheme } from '@waves/ui';

import { withScenicGroup } from '@/components/ScenicScope';
import { LIST_TILE, ListCard, ListItem, PlainHeader } from '@/components/standard';
import { LargeTitle, useCollapsingTitle } from '@/components/standard/CollapsingTitle';
import { SkeletonList } from '@/components/Skeletons';
import { type PickedContact } from '@/components/ContactPicker';
import {
  useAddGhostMember,
  useDecideMemberClaim,
  useGroup,
  useMemberClaims,
  useGroupInvites,
} from '@/data/hooks';
import { inviteLabel, inviteStatusByMember } from '@/lib/groupInvite';
import { useBlockedUsers } from '@/data/blocked';
import { useCompanyVendors } from '@/data/companyVendors';
import {
  displayName,
  groupLabel,
  isBlockedMember,
  isGhost,
  isViewer,
  payableAt,
  type MemberRow,
} from '@/data/types';
import { deviceSupportsUpi, fill, plural, useStrings, withDialCode } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { requestContacts } from '@/lib/contactPickerBridge';
import { friendlyError } from '@/lib/errors';
import { router } from '@/lib/navigation';
import { isPhoneCountryError } from '@/lib/phone';
import { useBottomClearance } from '@/lib/clearance';
import { AddPersonCard } from '@/components/company/AddPersonCard';
import { PersonAvatar } from '@/components/PersonAvatar';

function MembersScreen() {
  const theme = useTheme();
  const [collapseRef, collapse] = useCollapsingTitle();
  const clearance = useBottomClearance();
  const { t, locale } = useStrings();
  const { id } = useLocalSearchParams<{
    id: string;
    /** `1`: open the add-a-kid form (from "Add a child (no phone)" elsewhere). */
    addKid?: string;
  }>();
  const groupId = id ?? '';
  const { profile, session } = useAuth();

  const { group, members } = useGroup(groupId);
  const { blockedIds } = useBlockedUsers();
  const addGhost = useAddGhostMember(groupId);
  // Who has been asked to join (Invited · waiting) or said no (Declined).
  const inviteStates = inviteStatusByMember(useGroupInvites(groupId).data);
  const placeholderLabel = (memberId: string): string =>
    inviteLabel(inviteStates.get(memberId), t) ??
    (iAmAdmin ? t.link.placeholderTap : t.notJoinedYet);
  const claims = useMemberClaims(groupId);
  const decide = useDecideMemberClaim(groupId);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const ghosts = (members.data ?? []).filter(isGhost);
  // A vendor's login has no name of its own: it carries the vendor's.
  const vendorNames = new Map(
    useCompanyVendors(groupId).vendors.flatMap((v) =>
      v.memberId ? [[v.memberId, v.name] as const] : [],
    ),
  );
  const nameOf = (member: MemberRow): string =>
    member.role === 'vendor'
      ? (vendorNames.get(member.id) ?? t.companyVendors.vendorTitle)
      : displayName(member, profile?.id, blockedIds, t.misc.someone);
  const iAmAdmin = (members.data ?? []).some(
    (member) => isViewer(member, profile?.id) && member.role === 'admin' && !member.left_at,
  );
  // A manager adds employees to their own team (the server forces the team); only owners pick from past companies.
  const iAmManager = (members.data ?? []).some(
    (member) => isViewer(member, profile?.id) && member.role === 'manager' && !member.left_at,
  );
  const canAdd = iAmAdmin || iAmManager;

  /**
   * Answering a claim (ADR-006).
   *
   * The refusals are worth their own sentences: an admin who taps Confirm a
   * second later than another admin, or on a place somebody has since taken,
   * is not looking at a failure — they are looking at an answer that already
   * happened, and "something went wrong" would send them to check the network.
   */
  const answer = (claimId: string, approve: boolean): void => {
    setClaimError(null);
    decide.mutate(
      { claimId, approve },
      {
        onSuccess: (verdict) => {
          if (verdict.ok) return;
          const said =
            verdict.reason === 'ALREADY_DECIDED'
              ? t.claims.alreadyDecided
              : verdict.reason === 'ALREADY_A_MEMBER'
                ? t.claims.theyAreAlreadyIn
                : verdict.reason === 'NOT_CLAIMABLE'
                  ? t.claims.placeTaken
                  : verdict.reason === 'HAS_HISTORY'
                    ? t.claims.theyHaveHistory
                    : t.claims.decideFailed;
          setClaimError(said);
        },
        onError: (caught) =>
          setClaimError(friendlyError(caught, t.claims.decideFailed, 'claims.decide')),
      },
    );
  };

  /**
   * Several people at once, one call each — the server takes one member per
   * request and batching them here would only hide which of them failed.
   *
   * They are added in sequence rather than in parallel because a batch of
   * simultaneous writes to the same group races the balance triggers for no
   * benefit; nobody picks contacts fast enough for the wait to show.
   *
   * A failure part-way does not undo the ones already in. Adding somebody is
   * not a transaction — it is five separate acts — so the honest report is
   * which names did not make it, not a rollback nobody asked for.
   */
  const addPicked = async (people: readonly PickedContact[]): Promise<void> => {
    setError(null);
    setAdding(true);
    const failed: string[] = [];
    let reason: string | null = null;
    for (const person of people) {
      try {
        await addGhost.mutateAsync({
          name: person.name,
          email: person.email,
          phone: person.phone,
        });
      } catch (caught) {
        failed.push(person.name);
        // Report every refusal (friendlyError's side effect sends each to
        // Sentry); keep only the first one's words for the UI, so the message
        // can say why rather than only which names did not make it.
        const message = isPhoneCountryError(caught)
          ? withDialCode(t.people.phoneNeedsCountryCode)
          : friendlyError(caught, t.misc.tryAgainMoment, 'members.addPicked');
        if (!reason) reason = message;
      }
    }
    setAdding(false);
    if (failed.length === 0) return;
    setError(fill(t.misc.couldNotAddSome, { reason: reason ?? '' }));
  };

  // Contacts already used, so the picker can grey them out instead of letting
  // somebody add the same person twice. The server would collapse it anyway —
  // this just makes the reason visible.
  const alreadyAdded = new Set(
    (members.data ?? []).flatMap((member) =>
      [member.invite_email, member.invite_phone].filter((value): value is string => Boolean(value)),
    ),
  );

  // Opens the address book on its own screen rather than unfolding it inline.
  // Whoever is already in the group is greyed out there; the ticked people come
  // back through the bridge into `addPicked`.
  const openContactPicker = (): void => {
    requestContacts({
      initial: [],
      existing: alreadyAdded,
      onPicked: (people) => void addPicked(people),
    });
    router.push('/contact-picker');
  };

  return (
    <Screen edges={[]}>
      <PlainHeader
        title={t.members}
        subtitle={groupLabel(group.data, members.data ?? [])}
        collapse={collapse}
      />

      {/* The keyboard lifts the list, as on Add vehicle, so the add-member fields stay in view
          while typing. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          ref={collapseRef}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.md,
            paddingBottom: clearance,
            gap: theme.spacing.md,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <LargeTitle
            collapse={collapse}
            title={t.members}
            subtitle={groupLabel(group.data, members.data ?? [])}
          />
          {/* Above the member list, because it is a question and the list is not.
            Only admins ever see anything here: the function returns no rows to
            anybody else, so the screen does not have to know who is one. */}
          {(claims.data ?? []).length > 0 ? (
            <Card style={{ gap: theme.spacing.md }}>
              <Text variant="subheading">{t.claims.requestsTitle}</Text>
              {claimError ? <Callout tone="negative">{claimError}</Callout> : null}
              {(claims.data ?? []).map((claim) => (
                <View key={claim.id} style={{ gap: theme.spacing.sm }}>
                  <Row style={{ gap: theme.spacing.md }}>
                    <PersonAvatar name={claim.ghost_name ?? '?'} ghost />
                    <Text variant="body" style={{ flex: 1 }}>
                      {fill(t.claims.saysTheyAre, {
                        who: claim.requested_name ?? claim.requester_name ?? t.misc.unnamed,
                        name: claim.ghost_name ?? t.misc.unnamed,
                      })}
                    </Text>
                  </Row>
                  <Row style={{ gap: theme.spacing.sm }}>
                    <Button
                      label={t.claims.approve}
                      size="sm"
                      disabled={decide.isPending}
                      onPress={() => answer(claim.id, true)}
                    />
                    <Button
                      label={t.claims.decline}
                      size="sm"
                      variant="secondary"
                      disabled={decide.isPending}
                      onPress={() => answer(claim.id, false)}
                    />
                  </Row>
                </View>
              ))}
            </Card>
          ) : null}

          {canAdd && members.data ? (
            <AddPersonCard
              groupId={groupId}
              members={members.data}
              owner={iAmAdmin}
              busy={adding}
              error={error}
              onContacts={openContactPicker}
            />
          ) : null}

          {members.isLoading ? (
            <SkeletonList />
          ) : (
            <ListCard>
              {(members.data ?? []).map((member, index) => (
                <ListItem
                  key={member.id}
                  divider={index > 0}
                  title={nameOf(member)}
                  subtitle={
                    [
                      // Family: who they are to the family, first ("Wife · …").
                      null,
                      member.employee_id,
                      isViewer(member, profile?.id)
                        ? // A company roster shows the address, not a payment handle.
                          (session?.user?.email ?? undefined)
                        : !isBlockedMember(member, blockedIds)
                          ? (member.invite_email ?? member.invite_phone ?? undefined) ||
                            (isGhost(member) ? placeholderLabel(member.id) : undefined)
                          : isGhost(member)
                            ? placeholderLabel(member.id)
                            : isBlockedMember(member, blockedIds)
                              ? // A payment handle carries a name, an address or a
                                // phone number — masked for a blocked person.
                                deviceSupportsUpi()
                                ? t.misc.noUpiYet
                                : t.misc.noPaymentYet
                              : // `payableAt`, not the legacy column alone: the rail
                                // pair is where a handle lives now, and reading only
                                // `vpa`/`default_vpa` told everybody on Pix, PayID or
                                // Venmo that they had given nothing.
                                (payableAt(member)?.handle ??
                                (deviceSupportsUpi() ? t.misc.noUpiYet : t.misc.noPaymentYet)),
                    ]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  }
                  leading={
                    <PersonAvatar
                      member={member}
                      name={nameOf(member)}
                      ghost={isGhost(member) || isBlockedMember(member, blockedIds)}
                      size={LIST_TILE}
                    />
                  }
                  onPress={() =>
                    router.push(
                      `/group/${groupId}/member/${member.id}${isGhost(member) && iAmAdmin ? '?focus=link' : ''}`,
                    )
                  }
                  titleAccessory={
                    <Row style={{ gap: theme.spacing.xs }}>
                      {member.role === 'manager' ? (
                        <Badge label={t.company.manager} tone="brand" />
                      ) : null}
                      {member.role === 'vendor' ? (
                        <Badge label={t.companyVendors.vendorTitle} />
                      ) : null}
                      {member.role === 'admin' && !isGhost(member) ? (
                        <Badge
                          label={t.company.pillOwner}
                          tone="brand"
                          icon={(color) => (
                            <MaterialCommunityIcons name="crown" size={12} color={color} />
                          )}
                        />
                      ) : null}
                    </Row>
                  }
                  chevron
                />
              ))}
            </ListCard>
          )}

          {canAdd && ghosts.length > 0 ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <Badge label={plural(locale, ghosts.length, t.people.yetToJoin)} />
              <Text
                variant="caption"
                tone="brand"
                onPress={() => router.push(`/group/${groupId}/invite`)}
              >
                {t.people.sendInviteLink}
              </Text>
            </Row>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export default withScenicGroup(MembersScreen);
