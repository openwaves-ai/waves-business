/** A new business's Home: what to do first, instead of a page of zeroes. Each step ticks itself. */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button, iconSize, Text, useTheme } from '@waves/ui';

import { IconDisc } from '@/components/company/dashboard/overviewKit';
import { ListRow, SectionHeader, StandardCard } from '@/components/standard';
import { useCompanyClients } from '@/data/companyClients';
import { useCompanyDocs } from '@/data/companyDocuments';
import { useCompanyEntries, useCompanyProjects } from '@/data/companyEntries';
import { useStrings } from '@/i18n';
import { firstSteps, type FirstStep } from '@/lib/firstSteps';
import { router } from '@/lib/navigation';

const hiddenKey = (groupId: string) => `waves.firstSteps.${groupId}`;

const ICONS: Record<FirstStep, keyof typeof Ionicons.glyphMap> = {
  people: 'people-outline',
  site: 'business-outline',
  client: 'person-add-outline',
  estimate: 'document-text-outline',
};

export function FirstSteps({ groupId }: { groupId: string }) {
  const theme = useTheme();
  const { t } = useStrings();
  const s = t.firstSteps;
  const view = useCompanyEntries(groupId);
  const sites = useCompanyProjects(groupId);
  const { clients } = useCompanyClients(groupId);
  const { docs } = useCompanyDocs(groupId);
  // Hidden until storage answers, so a list the owner put away never flashes.
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(hiddenKey(groupId))
      .catch(() => null)
      .then((value) => {
        if (live) setHidden(value === '1');
      });
    return () => {
      live = false;
    };
  }, [groupId]);

  const steps = firstSteps({
    people: view.members.some((m) => m.id !== view.me?.id && m.role !== 'vendor' && !m.left_at),
    site: sites.length > 0,
    client: clients.length > 0,
    estimate: docs.length > 0,
  });
  if (hidden || !view.ready || view.suspended || steps.every((step) => step.done)) return null;

  const copy: Record<FirstStep, { title: string; body: string; href: string }> = {
    people: { title: s.stepPeople, body: s.stepPeopleBody, href: 'members' },
    site: { title: s.stepSite, body: s.stepSiteBody, href: 'company-budgets' },
    client: { title: s.stepClient, body: s.stepClientBody, href: 'company-client-add' },
    estimate: {
      title: s.stepEstimate,
      body: s.stepEstimateBody,
      href: 'company-bill-form?type=estimate',
    },
  };
  const hide = () => {
    setHidden(true);
    AsyncStorage.setItem(hiddenKey(groupId), '1').catch(() => {
      // Not remembered; the list is back on the next visit.
    });
  };

  return (
    <StandardCard style={{ gap: theme.spacing.sm }}>
      <SectionHeader title={s.firstTitle} />
      <Text variant="caption" tone="muted">
        {s.firstBody}
      </Text>
      {steps.map(({ step, done }, i) => (
        <ListRow
          key={step}
          leading={
            <IconDisc ink={theme.color.brand} size={36}>
              <Ionicons
                name={done ? 'checkmark' : ICONS[step]}
                size={iconSize.md}
                color={theme.color.brand}
              />
            </IconDisc>
          }
          title={done ? `${copy[step].title} · ${t.common.done}` : copy[step].title}
          subtitle={copy[step].body}
          divider={i < steps.length - 1}
          onPress={() => router.push(`/group/${groupId}/${copy[step].href}`)}
        />
      ))}
      <Button label={s.hide} variant="ghost" size="sm" onPress={hide} />
    </StandardCard>
  );
}
