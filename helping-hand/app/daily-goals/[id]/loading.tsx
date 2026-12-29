import { DailyGoalDetailSkeleton } from '@/components/Skeleton';

export default function DailyGoalDetailLoading() {
  return (
    <main className="hh-page-main" style={{ maxWidth: 1080 }}>
      <DailyGoalDetailSkeleton />
    </main>
  );
}
