import type { Metadata } from 'next';

import { CompaniesHome } from '@/components/CompaniesHome';

export const metadata: Metadata = {
  title: 'Sign in to Waves Business',
  description: 'Sign in to Waves Business to run your team, work, clients and payments.',
};

export default function Home() {
  return <CompaniesHome />;
}
