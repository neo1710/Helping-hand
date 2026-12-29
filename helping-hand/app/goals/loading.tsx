import { GoalCardsSkeleton } from '@/components/Skeleton';

export default function GoalsLoading() {
  return (
    <main className="hh-page-main" style={{ maxWidth: '100%' }}>
      <GoalCardsSkeleton count={6} />
    </main>
  );
}
