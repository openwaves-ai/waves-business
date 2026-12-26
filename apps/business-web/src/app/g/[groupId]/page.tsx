import { redirect } from 'next/navigation';

/** Joining and shared links land on /g/<id>; here every group is a business. */
export default async function GroupRedirect({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  redirect(`/c/${encodeURIComponent(groupId)}`);
}
