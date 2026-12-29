import { ProfileSkeleton } from '@/components/Skeleton';

export default function ProfileLoading() {
  return (
    <main className="hh-page-main" style={{ maxWidth: 840 }}>
      <ProfileSkeleton />
    </main>
  );
}
