/**
 * Adding somebody to a business: a name and a daily wage, and they are on the list. The person does
 * not need the app. Phone contacts and past businesses are the other two ways in; everything else
 * (ID, email, who they report to, sites) waits behind "More details".
 */
import { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Keyboard, Pressable, TextInput, View } from 'react-native';

import { Button, Callout, Card, Chip, ChipRow, iconSize, Row, Text, useTheme } from '@waves/ui';
import { EMPLOYEE_ID_MAX, staffPhoneError } from '@waves/core';

import { AddTile, Field, Helper } from '@/components/AddPersonParts';
import { PersonAvatar } from '@/components/PersonAvatar';
import {
  useAssignCompanyMember,
  useCompanyEntries,
  useCompanyProjects,
  useEmployeeIdTaken,
  useSetCompanyRate,
  useSetEmployeeId,
  useSetMemberProjects,
} from '@/data/companyEntries';
import { useAddCompanyPastPeople, useAddGhostMember, useCompanyPastPeople } from '@/data/hooks';
import { displayName, type MemberRow } from '@/data/types';
import { fill, useStrings, withDialCode } from '@/i18n';
import { errorLanguage } from '@/lib/errorLanguage';
import { foldPastPeople, searchPastPeople } from '@/lib/companyPastPeople';
import { friendlyError } from '@/lib/errors';
import { readDailyWage } from '@/lib/firstSteps';
import { isPhoneCountryError } from '@/lib/phone';
import { useToast } from '@/lib/toast';

export function AddPersonCard({
  groupId,
  members,
  owner,
  busy,
  error: outerError,
  onContacts,
}: {
  groupId: string;
  members: MemberRow[];
  /** Owners set wages, reporting lines and past people; a manager's hire joins their own team. */
  owner: boolean;
  /** People picked from contacts are being added. */
  busy: boolean;
  error: string | null;
  onContacts: () => void;
}) {
  const theme = useTheme();
  const { t } = useStrings();
  const toast = useToast();
  const { currency } = useCompanyEntries(groupId);
  const addGhost = useAddGhostMember(groupId);
  const setRate = useSetCompanyRate(groupId);
  const setEmployeeId = useSetEmployeeId(groupId);
  const isTaken = useEmployeeIdTaken(groupId, members);
  const assign = useAssignCompanyMember(groupId);
  const setSites = useSetMemberProjects(groupId);
  const sites = useCompanyProjects(groupId).filter((p) => !p.archived_at);
  const managers = members.filter((m) => m.role === 'manager' && !m.left_at);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [wage, setWage] = useState('');
  const [more, setMore] = useState(false);
  const [employeeId, setEmployeeIdDraft] = useState('');
  const [employeeIdError, setEmployeeIdError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  // Where the new person reports ('' = the owners) and which sites they are on.
  const [reportsTo, setReportsTo] = useState('');
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pastOpen, setPastOpen] = useState(false);
  const [pastQuery, setPastQuery] = useState('');
  const [pastPicked, setPastPicked] = useState<ReadonlySet<string>>(new Set());
  const addPast = useAddCompanyPastPeople(groupId);
  const past = useCompanyPastPeople(groupId, owner && pastOpen);
  const pastPeople = useMemo(() => foldPastPeople(past.data ?? []), [past.data]);
  const pastShown = useMemo(() => searchPastPeople(pastPeople, pastQuery), [pastPeople, pastQuery]);

  const inputStyle = {
    flex: 1,
    fontSize: 16,
    color: theme.color.text,
    paddingVertical: 0,
  } as const;

  const add = async (): Promise<void> => {
    const typedName = name.trim();
    if (!typedName || checking || addGhost.isPending) return;
    setError(null);
    setEmployeeIdError(null);
    const badPhone = staffPhoneError(phone, errorLanguage());
    if (badPhone) {
      setError(badPhone);
      return;
    }
    const rate = owner ? readDailyWage(wage, currency) : null;
    if (rate === 'invalid') {
      setError(t.company.rateInvalid);
      return;
    }
    const typedId = employeeId.trim();
    if (typedId) {
      setChecking(true);
      const taken = await isTaken(typedId);
      setChecking(false);
      if (taken) {
        setEmployeeIdError(t.company.employeeIdTaken);
        return;
      }
    }
    addGhost.mutate(
      { name: typedName, phone: phone.trim() || undefined, email: email.trim() || undefined },
      {
        // Everything below queues behind the add, so offline it lands in order.
        onSuccess: (memberId) => {
          if (rate !== null)
            setRate.mutate(
              {
                memberId,
                dailyRateMinor: rate.toString(),
                payType: 'daily',
                payAmountMinor: rate.toString(),
              },
              {
                onError: () => setError(fill(t.firstSteps.rateNotSaved, { name: typedName })),
              },
            );
          if (typedId) setEmployeeId.mutate({ memberId, employeeId: typedId });
          if (owner && reportsTo) assign.mutate({ memberId, managerId: reportsTo, reason: '' });
          if (siteIds.length > 0) setSites.mutate({ memberId, projectIds: siteIds });
          // The keyboard would cover both the message and the new row.
          Keyboard.dismiss();
          toast.show(fill(t.activityScreen.group.memberAdded, { name: typedName }));
          setName('');
          setPhone('');
          setWage('');
          setEmployeeIdDraft('');
          setEmail('');
          setReportsTo('');
          setSiteIds([]);
        },
        onError: (caught) =>
          setError(
            isPhoneCountryError(caught)
              ? withDialCode(t.people.phoneNeedsCountryCode)
              : friendlyError(caught, t.misc.couldNotAddGeneric, 'members.addGhost'),
          ),
      },
    );
  };

  const addPastPicked = (): void => {
    setError(null);
    // Keyed by a stable source id, so a refetch can never shift a tick onto someone else.
    const ids = pastPeople
      .filter((person) => pastPicked.has(person.sourceMemberIds[0]!))
      .flatMap((person) => person.sourceMemberIds);
    addPast.mutate(ids, {
      onSuccess: () => {
        setPastPicked(new Set());
        setPastOpen(false);
      },
      onError: (caught) =>
        setError(friendlyError(caught, t.misc.couldNotAddGeneric, 'members.addPastPeople')),
    });
  };

  return (
    <Card style={{ gap: theme.spacing.md, padding: 14 }}>
      <View>
        <Text variant="subheading">{t.company.addEmployee}</Text>
        <Text variant="caption" tone="muted">
          {t.firstSteps.addPersonBody}
        </Text>
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        <Field icon="person-outline">
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t.company.fullNameRequired}
            placeholderTextColor={theme.color.textFaint}
            accessibilityLabel={t.common.name}
            returnKeyType="next"
            style={inputStyle}
          />
        </Field>
        {owner ? (
          <Field icon="cash-outline">
            <TextInput
              value={wage}
              onChangeText={setWage}
              keyboardType="decimal-pad"
              placeholder={t.firstSteps.dailyWage}
              placeholderTextColor={theme.color.textFaint}
              accessibilityLabel={t.firstSteps.dailyWage}
              style={inputStyle}
            />
            <Text variant="caption" tone="muted">
              {currency}
            </Text>
          </Field>
        ) : null}
        <Field icon="call-outline">
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder={t.company.phoneOptional}
            placeholderTextColor={theme.color.textFaint}
            accessibilityLabel={t.company.phoneOptional}
            style={inputStyle}
          />
        </Field>

        {more ? (
          <>
            <Field icon="id-card-outline">
              <TextInput
                value={employeeId}
                onChangeText={(next) => {
                  setEmployeeIdDraft(next);
                  setEmployeeIdError(null);
                }}
                maxLength={EMPLOYEE_ID_MAX}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={t.company.employeeIdOptional}
                accessibilityLabel={t.company.employeeIdOptional}
                placeholderTextColor={theme.color.textFaint}
                style={inputStyle}
              />
            </Field>
            {employeeIdError ? <Callout tone="negative">{employeeIdError}</Callout> : null}
            <Field icon="mail-outline">
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={t.company.emailOptional}
                placeholderTextColor={theme.color.textFaint}
                accessibilityLabel={t.company.emailOptional}
                style={inputStyle}
              />
            </Field>
            <Helper>{t.company.emailHelper}</Helper>
            {owner && managers.length > 0 ? (
              <View style={{ gap: theme.spacing.xs }}>
                <Text variant="caption" tone="muted">
                  {t.company.reportsTo}
                </Text>
                <ChipRow
                  wrap
                  options={[
                    { value: '', label: t.company.owners },
                    ...managers.map((m) => ({
                      value: m.id as string,
                      label: displayName(m, null, null, t.misc.someone),
                    })),
                  ]}
                  value={reportsTo}
                  onChange={setReportsTo}
                />
              </View>
            ) : null}
            {sites.length > 0 ? (
              <View style={{ gap: theme.spacing.xs }}>
                <Text variant="caption" tone="muted">
                  {t.company.sites}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                  {sites.map((site) => {
                    const on = siteIds.includes(site.id);
                    return (
                      <Chip
                        key={site.id}
                        label={site.name}
                        selected={on}
                        repeatable
                        onPress={() =>
                          setSiteIds((cur) =>
                            on ? cur.filter((id) => id !== site.id) : [...cur, site.id],
                          )
                        }
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <Button
            label={t.expense.moreDetails}
            variant="ghost"
            size="sm"
            onPress={() => setMore(true)}
          />
        )}

        {error || outerError ? <Callout tone="negative">{error ?? outerError}</Callout> : null}
        <Button
          label={t.company.qaAddEmployee}
          fullWidth
          disabled={!name.trim() || addGhost.isPending || checking}
          onPress={() => void add()}
        />
      </View>

      <Row style={{ gap: theme.spacing.sm, alignItems: 'stretch' }}>
        <AddTile
          icon="people-outline"
          label={t.company.fromContacts}
          body={t.company.fromContactsBody}
          onPress={onContacts}
          tone="violet"
        />
        {owner ? (
          <AddTile
            icon="business-outline"
            label={t.company.fromPastCompany}
            body={t.company.fromPastCompanyBody}
            onPress={() => setPastOpen((open) => !open)}
            tone="blue"
          />
        ) : null}
      </Row>
      {owner && pastOpen ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Field icon="search-outline">
            <TextInput
              value={pastQuery}
              onChangeText={setPastQuery}
              placeholder={t.company.pastSearch}
              placeholderTextColor={theme.color.textFaint}
              accessibilityLabel={t.company.pastSearch}
              style={{
                flex: 1,
                fontSize: 16,
                color: theme.color.text,
                paddingVertical: theme.spacing.sm,
              }}
            />
          </Field>
          {past.isLoading ? <ActivityIndicator color={theme.color.brand} /> : null}
          {past.isError ? <Callout tone="negative">{t.company.pastLoadFailed}</Callout> : null}
          {past.data && pastShown.length === 0 ? (
            <Text variant="caption" tone="muted">
              {t.company.pastEmpty}
            </Text>
          ) : null}
          {pastShown.map((person) => {
            const key = person.sourceMemberIds[0]!;
            const on = pastPicked.has(key);
            return (
              <Pressable
                key={person.sourceMemberIds[0]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() =>
                  setPastPicked((prev) => {
                    const next = new Set(prev);
                    if (on) next.delete(key);
                    else next.add(key);
                    return next;
                  })
                }
              >
                <Row style={{ gap: theme.spacing.md, alignItems: 'center' }}>
                  <PersonAvatar name={person.name} ghost />
                  <View style={{ flex: 1 }}>
                    <Text variant="body" numberOfLines={1}>
                      {person.name}
                    </Text>
                    <Text variant="micro" tone="muted" numberOfLines={1}>
                      {fill(t.company.pastFrom, { companies: person.companies.join(', ') })}
                    </Text>
                  </View>
                  <Ionicons
                    name={on ? 'checkbox' : 'square-outline'}
                    size={iconSize.lg}
                    color={on ? theme.color.brand : theme.color.textMuted}
                  />
                </Row>
              </Pressable>
            );
          })}
          <Button
            label={fill(t.company.pastAddSelected, { n: String(pastPicked.size) })}
            disabled={pastPicked.size === 0 || addPast.isPending}
            onPress={addPastPicked}
          />
        </View>
      ) : null}

      {addGhost.isPending || busy || addPast.isPending ? (
        <ActivityIndicator color={theme.color.brand} />
      ) : null}
    </Card>
  );
}
