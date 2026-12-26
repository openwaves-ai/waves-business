import { Redirect, useLocalSearchParams } from 'expo-router';

import { CompanyHome } from '@/components/company/CompanyHome';
import { GroupNotFound } from '@/components/GroupNotFound';
import { withScenicGroup } from '@/components/ScenicScope';
import { useGroup } from '@/data/hooks';
import { GroupType } from '@/data/types';

/** A company's home. Any other kind of group belongs to Waves and goes back to the company list. */
function GroupScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { group } = useGroup(id);
  if (group.data && group.data.type !== GroupType.Company) return <Redirect href="/" />;
  if (!group.data && !group.isLoading) return <GroupNotFound groupId={id} />;
  return <CompanyHome groupId={id} />;
}

export default withScenicGroup(GroupScreen);
