import { ProfileSkeleton } from '@/components/Skeleton';

export default function PublicProfileLoading() {
  return (
    <main className="hh-page-main" style={{ maxWidth: 1040 }}>
      <ProfileSkeleton />
    </main>
  );
}
