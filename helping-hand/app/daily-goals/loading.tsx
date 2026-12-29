import { DailyGoalCardsSkeleton } from '@/components/Skeleton';

export default function DailyGoalsLoading() {
  return (
    <main className="hh-page-main" style={{ maxWidth: 1440 }}>
      <DailyGoalCardsSkeleton count={3} />
    </main>
  );
}
