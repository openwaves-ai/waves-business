import { useLocalSearchParams } from 'expo-router';

import { CompanyExport } from '@/components/company/CompanyExport';
import { withScenicGroup } from '@/components/ScenicScope';

function GroupExportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CompanyExport groupId={id ?? ''} />;
}

export default withScenicGroup(GroupExportScreen);
