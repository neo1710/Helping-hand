import { NotificationsSkeleton } from '@/components/Skeleton';

export default function NotificationsLoading() {
  return (
    <main className="hh-page-main" style={{ maxWidth: 860 }}>
      <NotificationsSkeleton count={4} />
    </main>
  );
}
