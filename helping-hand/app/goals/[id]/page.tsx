'use client';
import { useFeedback } from '@/components/Feedback';
import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft,
  FiGlobe,
  FiUserPlus,
  FiClock,
  FiCheck,
  FiAward,
  FiX,
  FiGift,
  FiCheckCircle,
  FiLock,
  FiUsers,
  FiShield,
  FiTrash2,
  FiSend,
  FiLogOut,
  FiEdit2,
  FiArrowRight,
  FiCalendar,
  FiPlusCircle,
  FiTarget,
} from 'react-icons/fi';
import Avatar, { AvatarConfig } from '@/components/Avatar';
import GoalJourneyMap, { CheckpointRewardItem } from '@/components/GoalJourneyMap';
import { GoalJourneySkeleton } from '@/components/Skeleton';
import { SignInPrompt } from '@/components/AuthGate';

interface LogEntry {
  _id?: string;
  userId?: string;
  username?: string;
  amount: number;
  note: string;
  date: string;
}

interface GoalMember {
  _id: string;
  user?: {
    _id: string;
    username: string;
    name: string;
    picture?: string;
  };
  auth0Id: string;
  role: 'creator' | 'member';
  status: 'active' | 'pending_approval' | 'invited';
  joinedAt: string;
  progress: number;
  customAvatar?: {
    name?: string;
    tone?: string;
    skin?: string;
    hairStyle?: string;
    hairColor?: string;
    accessory?: string;
    expression?: string;
  };
  log: LogEntry[];
}

interface RankingItem {
  memberId: string;
  userId: string;
  username: string;
  name: string;
  picture: string;
  progress: number;
  percentage: number;
  joinedAt: string;
  role: string;
}

interface Goal {
  _id: string;
  name: string;
  description?: string;
  goalType: 'personal' | 'collaborative' | 'competitive' | 'open';
  accessType?: 'public' | 'invite_only';
  target: number;
  unit: string;
  startDate: string;
  endDate: string;
  progress: number;
  avatarIndex: number;
  avatarTone: string;
  avatarSkin?: string;
  avatarHair?: string;
  avatarHairColor?: string;
  customAvatar?: {
    name?: string;
    tone?: string;
    skin?: string;
    hairStyle?: string;
    hairColor?: string;
    accessory?: string;
    expression?: string;
  };
  status: 'active' | 'completed' | 'abandoned';
  checkpoints: number;
  rewards: CheckpointRewardItem[];
  creator?: {
    _id: string;
    username: string;
    name: string;
    picture?: string;
  };
  members: GoalMember[];
  log: LogEntry[];
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function daysBetween(a: string, b: string) {
  return Math.ceil((new Date(b).getTime() - new Date(a).getTime()) / (1000 * 60 * 60 * 24));
}

export default function GoalJourneyPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '100vh', background: 'transparent' }}>
                    <GoalJourneySkeleton />
        </div>
      }
    >
      <GoalJourneyContent />
    </Suspense>
  );
}

function GoalJourneyContent() {
  const { showToast, confirmAction } = useFeedback();
  const params = useParams();
  const router = useRouter();
  const id = (params?.id as string) || '';

  const [goal, setGoal] = useState<Goal | null>(null);
  const [currentUserId, setCurrentUserId] = useState('');
  const [currentUsername, setCurrentUsername] = useState('');
  const [currentUserAvatar, setCurrentUserAvatar] = useState<any>(null);
  const [isCreator, setIsCreator] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [isUpcoming, setIsUpcoming] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [membershipStatus, setMembershipStatus] = useState<'active' | 'pending_approval' | 'invited' | 'none'>('none');
  const [userProgress, setUserProgress] = useState(0);
  const [rankings, setRankings] = useState<RankingItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');

  // Logging progress state
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [logging, setLogging] = useState(false);
  const [unlockedRewardAlert, setUnlockedRewardAlert] = useState<string | null>(null);

  // Edit log state
  const [editingLog, setEditingLog] = useState<{ _id: string; amount: string; note: string } | null>(null);
  const [savingLog, setSavingLog] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  // Invite state
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState('');

  // Join and Leave state
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Extend Deadline state (Creator only, when goal not completed)
  const [extendingDeadline, setExtendingDeadline] = useState(false);
  const [newEndDate, setNewEndDate] = useState('');
  const [savingExtension, setSavingExtension] = useState(false);
  const [extensionError, setExtensionError] = useState('');

  // User Profile Inspection state
  const [inspectingUsername, setInspectingUsername] = useState<string | null>(null);
  const [inspectedProfile, setInspectedProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const openUserProfile = async (uname: string) => {
    if (!uname) return;
    const clean = uname.replace(/^@/, '').trim();
    setInspectingUsername(clean);
    setLoadingProfile(true);
    setInspectedProfile(null);
    try {
      const res = await fetch(`/api/user/profile/${encodeURIComponent(clean)}`);
      const d = await res.json();
      if (res.ok) {
        setInspectedProfile(d);
      } else {
        setInspectedProfile({ error: d.error || 'Profile not found' });
      }
    } catch {
      setInspectedProfile({ error: 'Failed to load profile' });
    } finally {
      setLoadingProfile(false);
    }
  };

  const fetchGoalDetails = async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/goals/${id}`);
      const data = await res.json();
      if (res.ok && data.goal) {
        setGoal(data.goal);
        setCurrentUserId(data.currentUserId || '');
        setCurrentUsername(data.currentUsername || '');
        setCurrentUserAvatar(data.currentUserAvatar || data.currentUserProfile?.customAvatar || null);
        setIsCreator(data.isCreator || false);
        setIsExpired(data.isExpired || false);
        setIsUpcoming(data.isUpcoming || false);
        setIsEnded(data.isEnded || false);
        setMembershipStatus(data.membershipStatus || 'none');
        setUserProgress(data.userProgress ?? data.goal.progress);
        setRankings(data.rankings || []);
      } else if (res.status === 401) {
        setAuthRequired(true);
      } else {
        setError(data.error || 'Goal not found.');
      }
    } catch {
      setError('Failed to load goal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoalDetails();
  }, [id]);

  const handleLog = async (quickAmount?: number) => {
    const logAmount = quickAmount ?? Number(amount);
    if (!logAmount || logAmount <= 0) return;
    setLogging(true);
    setUnlockedRewardAlert(null);

    const oldProg = goal?.goalType === 'collaborative' || goal?.goalType === 'personal'
      ? (goal?.progress || 0)
      : userProgress;

    try {
      const res = await fetch(`/api/goals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: logAmount, note }),
      });
      const data = await res.json();
      if (res.ok && data.goal) {
        setGoal(data.goal);
        setAmount('');
        setNote('');
        fetchGoalDetails();

        // Check if a checkpoint reward was freshly unlocked!
        const newProg = oldProg + logAmount;
        const target = data.goal.target;
        const numCheckpoints = data.goal.checkpoints || 4;

        for (let i = 1; i <= numCheckpoints; i++) {
          const threshold = target * (i / numCheckpoints);
          if (oldProg < threshold && newProg >= threshold) {
            const rewardName = data.goal.rewards?.[i - 1]?.reward || `Milestone ${i} Reward`;
            setUnlockedRewardAlert(`Unlocked Checkpoint ${i} Reward: ${rewardName}!`);
            break;
          }
        }
      } else {
        showToast(data.error || 'Failed to log progress', 'error');
      }
    } catch {
      showToast('Error updating goal', 'error');
    } finally {
      setLogging(false);
    }
  };

  const handleJoinGoal = async () => {
    setJoining(true);
    try {
      const res = await fetch(`/api/goals/${id}/join`, { method: 'POST' });
      const data = await res.json();
      showToast(data.message || data.error || (res.ok ? 'Request sent.' : 'Could not join goal.'), res.ok ? 'success' : 'error');
      fetchGoalDetails();
    } catch {
      showToast('Failed to send join request.', 'error');
    } finally {
      setJoining(false);
    }
  };

  const handleLeaveGoal = async () => {
    if (!(await confirmAction('Leave goal', 'You will no longer be a participant.'))) return;
    setLeaving(true);
    try {
      const res = await fetch(`/api/goals/${id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave' }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'You have left the goal.');
        router.push('/goals');
      } else {
        showToast(data.error || 'Failed to leave goal', 'error');
      }
    } catch {
      showToast('Error leaving goal', 'error');
    } finally {
      setLeaving(false);
    }
  };

  const handleSaveEditedLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog || !editingLog._id) return;
    const amt = Number(editingLog.amount);
    if (!amt || amt <= 0) {
      showToast('Please enter a valid amount greater than 0.', 'error');
      return;
    }
    setSavingLog(true);
    try {
      const res = await fetch(`/api/goals/${id}/logs/${editingLog._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amt, note: editingLog.note }),
      });
      const data = await res.json();
      if (res.ok) {
        setEditingLog(null);
        fetchGoalDetails();
      } else {
        showToast(data.error || 'Failed to update log', 'error');
      }
    } catch {
      showToast('Error updating log', 'error');
    } finally {
      setSavingLog(false);
    }
  };

  const handleDeleteLog = async (logId?: string) => {
    if (!logId) return;
    if (!(await confirmAction('Delete log entry', 'Your progress will be adjusted accordingly.'))) return;
    setDeletingLogId(logId);
    try {
      const res = await fetch(`/api/goals/${id}/logs/${logId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok) {
        fetchGoalDetails();
      } else {
        showToast(data.error || 'Failed to delete log', 'error');
      }
    } catch {
      showToast('Error deleting log', 'error');
    } finally {
      setDeletingLogId(null);
    }
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteUsername.trim()) return;
    setInviting(true);
    setInviteMsg('');

    try {
      const res = await fetch(`/api/goals/${id}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: inviteUsername.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setInviteMsg(data.message || 'Invitation sent!');
        setInviteUsername('');
        fetchGoalDetails();
      } else {
        setInviteMsg(data.error || 'Failed to invite user.');
      }
    } catch {
      setInviteMsg('Network error sending invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleMemberAction = async (memberId: string, action: 'accept' | 'reject') => {
    try {
      const res = await fetch(`/api/goals/${id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, action }),
      });
      const data = await res.json();
      if (res.ok) {
        fetchGoalDetails();
      } else {
        showToast(data.error || 'Failed to update member', 'error');
      }
    } catch {
      showToast('Network error updating member.', 'error');
    }
  };

  const handleSetExtensionPreset = (days: number) => {
    const base = goal?.endDate ? new Date(goal.endDate) : new Date();
    const startFrom = base.getTime() > Date.now() ? base : new Date();
    const target = new Date(startFrom);
    target.setDate(target.getDate() + days);
    setNewEndDate(target.toISOString().split('T')[0]);
  };

  const handleSaveExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEndDate) {
      setExtensionError('Please pick a new deadline date.');
      return;
    }
    const newDateObj = new Date(newEndDate);
    if (newDateObj <= new Date()) {
      setExtensionError('New deadline must be in the future.');
      return;
    }
    if (goal && newDateObj <= new Date(goal.startDate)) {
      setExtensionError('New deadline must be after the start date.');
      return;
    }

    setSavingExtension(true);
    setExtensionError('');
    try {
      const res = await fetch(`/api/goals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endDate: newEndDate }),
      });
      const data = await res.json();
      if (res.ok && data.goal) {
        setGoal(data.goal);
        setExtendingDeadline(false);
        setNewEndDate('');
        fetchGoalDetails();
      } else {
        setExtensionError(data.error || 'Failed to extend deadline');
      }
    } catch {
      setExtensionError('Network error extending deadline.');
    } finally {
      setSavingExtension(false);
    }
  };

  const handleDelete = async () => {
    if (!(await confirmAction('Delete goal', 'This action cannot be undone.'))) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/goals/${id}`, { method: 'DELETE' });
      if (res.ok) {
        router.push('/goals');
      } else {
        showToast('Failed to delete goal', 'error');
      }
    } catch {
      showToast('Error deleting goal', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent' }}>
                <GoalJourneySkeleton />
      </div>
    );
  }

  if (authRequired) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent', color: 'var(--ink)' }}>
                <div style={{ padding: '0 16px' }}>
          <SignInPrompt
            title="Sign in to view this goal"
            description="This goal is private or requires an account. Please sign in to view your journey and log progress."
          />
        </div>
      </div>
    );
  }

  if (error || !goal) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent', color: 'var(--ink)' }}>
                <main style={{ maxWidth: 800, margin: '60px auto', textAlign: 'center', padding: '0 20px' }}>
          <h2 style={{ fontSize: 'var(--text-h2)', marginBottom: 12 }}>{error || 'Goal not found'}</h2>
          <Link
            href="/goals"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              marginTop: 16,
              background: 'var(--brand)',
              color: '#fff',
              padding: '11px 24px',
              borderRadius: 10,
              textDecoration: 'none',
              fontWeight: 700,
            }}
          >
            <FiArrowLeft style={{ fontSize: 16 }} />
            <span>Back to Goals</span>
          </Link>
        </main>
      </div>
    );
  }

  const now = new Date();
  const isGoalUpcoming = isUpcoming || (goal ? new Date(goal.startDate).getTime() > now.getTime() : false);
  const isGoalEnded = isEnded || isExpired || (goal ? new Date(goal.endDate).getTime() < now.getTime() : false);
  const isGoalCompleted = goal.status === 'completed';

  const displayProgress = goal.goalType === 'competitive' || goal.goalType === 'open'
    ? userProgress
    : goal.progress;

  const hasUserCompleted = (goal.goalType === 'competitive' || goal.goalType === 'open')
    ? (userProgress >= goal.target)
    : (goal.progress >= goal.target);

  const journeyPercent = goal.target > 0 ? Math.min(100, (displayProgress / goal.target) * 100) : 0;
  const pct = Math.round(journeyPercent);
  const daysTotal = daysBetween(goal.startDate, goal.endDate);
  const nowStr = now.toISOString();
  const daysRemaining = Math.max(0, daysBetween(nowStr, goal.endDate));
  const daysUntilStart = isGoalUpcoming
    ? Math.max(1, Math.ceil((new Date(goal.startDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const numCheckpoints = goal.checkpoints || 4;
  const checkpointsList = Array.from({ length: numCheckpoints }).map((_, i) => {
    const val = Math.round((goal.target * ((i + 1) / numCheckpoints)) * 10) / 10;
    const isReached = displayProgress >= val;
    const rewardText = goal.rewards?.[i]?.reward || `Milestone ${i + 1} Celebration`;
    return {
      index: i + 1,
      value: val,
      isReached,
      reward: rewardText,
    };
  });

  const pendingRequests = goal.members?.filter(m => m.status === 'pending_approval') || [];
  const activeMembers = goal.members?.filter(m => m.status === 'active') || [];

  const effectiveRankings = (() => {
    if (rankings && rankings.length > 0) {
      return rankings;
    }

    if (activeMembers && activeMembers.length > 0) {
      return [...activeMembers]
        .map(m => {
          const u = m.user;
          const prog = m.progress || 0;
          const pct = goal.target > 0 ? Math.min(100, Math.round((prog / goal.target) * 100)) : 0;
          return {
            memberId: m._id,
            userId: m.auth0Id,
            name: u?.name || 'Member',
            username: u?.username || 'member',
            progress: prog,
            percentage: pct,
            picture: u?.picture || '',
            joinedAt: m.joinedAt || '',
            role: m.role || 'member',
            customAvatar: m.customAvatar,
          };
        })
        .sort((a, b) => b.progress - a.progress);
    }

    // Fallback for personal / solo goals
    const myName = currentUsername || goal.creator?.name || 'You';
    const myUsername = currentUsername || goal.creator?.username || 'you';
    const myProg = displayProgress || 0;
    const myPct = goal.target > 0 ? Math.min(100, Math.round((myProg / goal.target) * 100)) : 0;
    return [
      {
        memberId: 'self',
        userId: currentUserId || 'self',
        name: myName,
        username: myUsername,
        progress: myProg,
        percentage: myPct,
        picture: goal.creator?.picture || '',
        joinedAt: goal.startDate || '',
        role: 'creator',
        customAvatar: currentUserAvatar || goal.customAvatar,
      },
    ];
  })();

  const myRankIndex = effectiveRankings.findIndex(
    r => r.userId === currentUserId || (currentUsername && r.username === currentUsername) || r.memberId === 'self'
  );
  const top3 = effectiveRankings.slice(0, 3);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', color: 'var(--ink)' }}>
      
      <main
        style={{
          maxWidth: '100%',
          margin: '0 auto',
          padding: 'clamp(18px, 2.5vw, 36px) clamp(16px, 3vw, 44px) 80px',
          boxSizing: 'border-box',
          width: '100%',
        }}
      >
        {/* Top Back & Action Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 24,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <Link
            href="/goals"
            style={{
              color: 'var(--ink-muted)',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 'var(--text-body)',
              fontWeight: 600,
            }}
          >
            <FiArrowLeft />
            <span>Back to all goals</span>
          </Link>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {membershipStatus === 'none' && !isCreator && (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleJoinGoal}
                disabled={joining || isExpired}
                style={{
                  background: 'var(--brand)',
                  color: '#fff',
                  border: 'none',
                  padding: '9px 18px',
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: isExpired ? 'not-allowed' : 'pointer',
                  opacity: isExpired ? 0.6 : 1,
                  boxShadow: '0 4px 14px var(--neon-glow)',
                  minHeight: 40,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {joining ? (
                  'Joining...'
                ) : goal.goalType === 'open' ? (
                  <>
                    <FiGlobe style={{ fontSize: 15 }} />
                    <span>Join Open Goal</span>
                  </>
                ) : (
                  <>
                    <FiUserPlus style={{ fontSize: 15 }} />
                    <span>Request to Join</span>
                  </>
                )}
              </motion.button>
            )}

            {membershipStatus === 'pending_approval' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: 'rgba(245, 158, 11, 0.15)',
                    color: '#f59e0b',
                    padding: '6px 12px',
                    borderRadius: 20,
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <FiClock style={{ fontSize: 13 }} />
                  <span>Request Pending Approval</span>
                </span>
                <button
                  type="button"
                  onClick={handleLeaveGoal}
                  disabled={leaving}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--line)',
                    color: 'var(--ink-muted)',
                    borderRadius: 8,
                    padding: '6px 10px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel Request
                </button>
              </div>
            )}

            {membershipStatus === 'active' && !isCreator && (
              <button
                type="button"
                onClick={handleLeaveGoal}
                disabled={leaving}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#ef4444',
                  borderRadius: 10,
                  padding: '8px 16px',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: leaving ? 'not-allowed' : 'pointer',
                  minHeight: 40,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <FiLogOut style={{ fontSize: 14 }} />
                <span>{leaving ? 'Leaving...' : 'Leave Goal'}</span>
              </button>
            )}

            {membershipStatus === 'invited' && (
              <button
                type="button"
                onClick={() => handleMemberAction(goal.members.find(m => m.auth0Id === currentUserId)?._id || '', 'accept')}
                style={{
                  background: '#3fcf8e',
                  color: '#fff',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  minHeight: 40,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <FiCheck style={{ fontSize: 14 }} />
                <span>Accept Invitation</span>
              </button>
            )}

            {isCreator && !isGoalCompleted && (
              <button
                type="button"
                onClick={() => {
                  setNewEndDate('');
                  setExtensionError('');
                  setExtendingDeadline(true);
                }}
                style={{
                  background: 'var(--brand-soft)',
                  border: '1px solid var(--brand)',
                  color: 'var(--brand)',
                  borderRadius: 10,
                  padding: '7px 14px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  minHeight: 38,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <FiCalendar style={{ fontSize: 13 }} />
                <span>Extend Deadline</span>
              </button>
            )}

            {isCreator && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#ef4444',
                  borderRadius: 10,
                  padding: '7px 14px',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  minHeight: 38,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <FiTrash2 style={{ fontSize: 13 }} />
                <span>{deleting ? 'Deleting...' : 'Delete Goal'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Milestone Unlock Alert Banner */}
        <AnimatePresence>
          {unlockedRewardAlert && (
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              style={{
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: '#fff',
                padding: '14px 18px',
                borderRadius: 16,
                marginBottom: 20,
                boxShadow: '0 8px 24px rgba(16, 185, 129, 0.4)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FiAward style={{ fontSize: 24 }} />
                <span style={{ fontSize: 'var(--text-body)', fontWeight: 800 }}>{unlockedRewardAlert}</span>
              </div>
              <button
                type="button"
                onClick={() => setUnlockedRewardAlert(null)}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: 'none',
                  color: '#fff',
                  borderRadius: 8,
                  padding: '5px 10px',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <FiX style={{ fontSize: 13 }} />
                <span>Dismiss</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full-width Responsive Two-Column Layout (Main Journey + Right Sidebar for Leaderboard) */}
        <div className="goal-page-layout">
          {/* ── Left Column (Main Journey) ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0, width: '100%' }}>
            {/* Hero Banner (Responsive 2-col or stacked) */}
            <div
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 20,
                padding: 'clamp(18px, 3.5vw, 28px)',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
              }}
            >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 16,
            }}
          >
            <div style={{ flex: '1 1 280px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 20,
                    background: 'var(--brand-soft)',
                    color: 'var(--brand)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  {goal.goalType} Goal
                </span>

                {(goal.goalType === 'collaborative' || goal.goalType === 'competitive') && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: goal.accessType === 'invite_only' ? 'rgba(239, 68, 68, 0.15)' : 'var(--brand-soft)',
                      color: goal.accessType === 'invite_only' ? '#f87171' : 'var(--brand)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {goal.accessType === 'invite_only' ? (
                      <>
                        <FiLock style={{ fontSize: 11 }} />
                        <span>Invite-Only</span>
                      </>
                    ) : (
                      <>
                        <FiGlobe style={{ fontSize: 11 }} />
                        <span>Public Goal</span>
                      </>
                    )}
                  </span>
                )}

                {isGoalUpcoming ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: 'rgba(6, 182, 212, 0.14)',
                      color: '#38bdf8',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <FiClock style={{ fontSize: 11 }} />
                    <span>Upcoming • Starts in {daysUntilStart}d</span>
                  </span>
                ) : isGoalEnded ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: 'rgba(156, 163, 175, 0.15)',
                      color: '#9ca3af',
                      border: '1px solid var(--line)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <FiClock style={{ fontSize: 11 }} />
                    <span>Ended</span>
                  </span>
                ) : isGoalCompleted ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: 'rgba(63, 207, 142, 0.15)',
                      color: '#3fcf8e',
                      border: '1px solid rgba(63, 207, 142, 0.3)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <FiCheckCircle style={{ fontSize: 11 }} />
                    <span>Completed</span>
                  </span>
                ) : (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: 'rgba(63, 207, 142, 0.12)',
                      color: '#3fcf8e',
                      border: '1px solid rgba(63, 207, 142, 0.25)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <FiCheckCircle style={{ fontSize: 11 }} />
                    <span>Active</span>
                  </span>
                )}

                <span style={{ color: 'var(--ink-muted)', fontSize: 12.5 }}>
                  {formatDate(goal.startDate)} – {formatDate(goal.endDate)}
                </span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(22px, 4.5vw, 32px)',
                  fontWeight: 800,
                  margin: '0 0 8px',
                  color: 'var(--ink)',
                  wordBreak: 'break-word',
                }}
              >
                {goal.name}
              </h1>

              {goal.description && (
                <p style={{ color: 'var(--ink-muted)', fontSize: 13.5, margin: '0 0 10px', lineHeight: 1.5 }}>
                  {goal.description}
                </p>
              )}

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 13, color: 'var(--ink-muted)' }}>
                <span>
                  Target: <strong style={{ color: 'var(--ink)' }}>{goal.target} {goal.unit}</strong>
                </span>
                <span>•</span>
                <span>
                  {isGoalUpcoming ? (
                    <>Starts in: <strong style={{ color: '#38bdf8' }}>{daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'}</strong></>
                  ) : isGoalEnded ? (
                    <>Duration: <strong style={{ color: 'var(--ink)' }}>Ended ({daysTotal} days total)</strong></>
                  ) : (
                    <>Days Remaining: <strong style={{ color: 'var(--ink)' }}>{daysRemaining} of {daysTotal}</strong></>
                  )}
                </span>
                <span>•</span>
                <span>
                  Creator:{' '}
                  <button
                    type="button"
                    onClick={() => openUserProfile(goal.creator?.username || '')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--brand)',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                      fontSize: 13,
                      textDecoration: 'underline',
                      textUnderlineOffset: 2,
                    }}
                  >
                    @{goal.creator?.username || 'user'}
                  </button>
                </span>
              </div>
            </div>

            {/* Percentage & Progress Bar Block */}
            <div
              style={{
                flex: '1 1 200px',
                textAlign: 'left',
                background: 'var(--bg)',
                padding: '16px 18px',
                borderRadius: 14,
                border: '1px solid var(--line)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 'clamp(28px, 6vw, 38px)', fontWeight: 900, color: 'var(--brand)', lineHeight: 1 }}>
                  {pct}%
                </span>
                <span style={{ color: 'var(--ink-muted)', fontSize: 13, fontWeight: 600 }}>
                  {displayProgress} / {goal.target} {goal.unit}
                </span>
              </div>

              <div style={{ color: 'var(--ink-subtle)', fontSize: 11.5, marginTop: 4 }}>
                {goal.goalType === 'competitive' || goal.goalType === 'open' ? 'Your personal progress' : 'Overall goal progress'}
              </div>

              <div
                style={{
                  background: 'var(--surface-raised)',
                  borderRadius: 8,
                  height: 8,
                  width: '100%',
                  marginTop: 10,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    background: 'var(--brand-gradient)',
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 8,
                    transition: 'width 0.6s ease',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Journey Map Section ── */}
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 20,
            padding: 'clamp(16px, 3vw, 24px)',
            marginBottom: 28,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 style={{ fontSize: 'clamp(17px, 3vw, 20px)', fontWeight: 800, margin: 0, color: 'var(--ink)' }}>
                Roadmap & Milestones
              </h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13, margin: '2px 0 0' }}>
                Choose a world and tap a milestone to see its reward.
              </p>
            </div>
            <span
              style={{
                background: 'var(--brand-soft)',
                color: 'var(--brand)',
                padding: '3px 12px',
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {numCheckpoints} Checkpoints
            </span>
          </div>

          <GoalJourneyMap
            target={goal.target}
            progress={journeyPercent}
            unit={goal.unit}
            checkpoints={numCheckpoints}
            avatarIndex={goal.avatarIndex}
            customAvatar={
              currentUserAvatar ||
              goal.members?.find(m => m.auth0Id === currentUserId)?.customAvatar ||
              goal.customAvatar
            }
            goalName={goal.name}
            rewards={goal.rewards || []}
          />
        </div>

{/* ── Progress Logging & History Cards ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20 }}>
          {/* Progress Logger */}
          <div
            id="progress-logger-card"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: 'clamp(18px, 3vw, 26px)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, marginBottom: 4, color: 'var(--ink)' }}>
                Log Your Progress
              </h3>
              <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 14 }}>
                Advance along the roadmap and unlock rewards as you hit checkpoints!
              </p>

              {membershipStatus !== 'active' && !isCreator ? (
                <div
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--line)',
                    borderRadius: 14,
                    padding: 'clamp(14px, 3vw, 24px) clamp(12px, 2.8vw, 18px)',
                    textAlign: 'center',
                  }}
                >
                  <FiLock style={{ fontSize: 24, color: 'var(--ink-muted)', marginBottom: 6 }} />
                  <h4 style={{ fontSize: 'var(--text-h3)', fontWeight: 700, color: 'var(--ink)' }}>Join to Log Progress</h4>
                  <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 4, marginBottom: 14 }}>
                    You must be an active participant of this goal to record milestone progress.
                  </p>
                  <button
                    type="button"
                    onClick={handleJoinGoal}
                    disabled={joining || isGoalEnded}
                    style={{
                      background: 'var(--brand)',
                      color: '#fff',
                      border: 'none',
                      padding: '10px 20px',
                      borderRadius: 10,
                      fontWeight: 700,
                      fontSize: 13.5,
                      cursor: isGoalEnded ? 'not-allowed' : 'pointer',
                      opacity: isGoalEnded ? 0.6 : 1,
                    }}
                  >
                    {joining ? 'Joining...' : 'Join Goal'}
                  </button>
                </div>
              ) : isGoalUpcoming ? (
                <div
                  style={{
                    background: 'rgba(6, 182, 212, 0.08)',
                    border: '1.5px solid var(--brand-border)',
                    borderRadius: 14,
                    padding: 'clamp(14px, 3vw, 24px) clamp(12px, 2.8vw, 18px)',
                    textAlign: 'center',
                  }}
                >
                  <FiClock style={{ fontSize: 26, color: '#38bdf8', marginBottom: 8 }} />
                  <h4 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)' }}>Goal Starts on {formatDate(goal.startDate)}</h4>
                  <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 6, lineHeight: 1.5 }}>
                    This goal is scheduled to begin in <strong style={{ color: '#38bdf8' }}>{daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'}</strong>.
                    Progress logging will unlock automatically as soon as the goal starts!
                  </p>
                </div>
              ) : isGoalEnded ? (
                <div
                  style={{
                    background: 'rgba(156, 163, 175, 0.08)',
                    border: '1.5px solid var(--line)',
                    borderRadius: 14,
                    padding: 'clamp(14px, 3vw, 24px) clamp(12px, 2.8vw, 18px)',
                    textAlign: 'center',
                  }}
                >
                  <FiClock style={{ fontSize: 26, color: 'var(--ink-muted)', marginBottom: 8 }} />
                  <h4 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)' }}>Goal Journey Ended</h4>
                  <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 6, lineHeight: 1.5 }}>
                    The deadline for this goal passed on {formatDate(goal.endDate)}. Further progress logs are closed.
                  </p>
                  {isCreator && !isGoalCompleted && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                      <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 10 }}>
                        Target was not completed. As the creator, you can extend the deadline to give participants more time to finish.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNewEndDate('');
                          setExtensionError('');
                          setExtendingDeadline(true);
                        }}
                        style={{
                          background: 'var(--brand)',
                          color: '#fff',
                          border: 'none',
                          padding: '9px 18px',
                          borderRadius: 10,
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          minHeight: 40,
                        }}
                      >
                        <FiCalendar style={{ fontSize: 14 }} />
                        <span>Extend Deadline</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : hasUserCompleted ? (
                <div
                  style={{
                    background: 'rgba(63, 207, 142, 0.1)',
                    border: '1.5px solid #3fcf8e',
                    borderRadius: 14,
                    padding: 'clamp(14px, 3vw, 24px) clamp(12px, 2.8vw, 18px)',
                    textAlign: 'center',
                  }}
                >
                  <FiCheckCircle style={{ fontSize: 28, color: '#3fcf8e', marginBottom: 8 }} />
                  <h4 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: '#3fcf8e' }}>Target Completed! 🎉</h4>
                  <p style={{ color: 'var(--ink)', fontSize: 13.5, fontWeight: 700, marginTop: 4 }}>
                    You have reached 100% of your target ({userProgress} / {goal.target} {goal.unit})!
                  </p>
                  {goal.goalType === 'competitive' ? (
                    <p style={{ color: 'var(--ink-muted)', fontSize: 12.5, marginTop: 6, lineHeight: 1.5 }}>
                      The competition continues for remaining competitors until everyone finishes or the deadline arrives. Check your ranking on the leaderboard above!
                    </p>
                  ) : (
                    <p style={{ color: 'var(--ink-muted)', fontSize: 12.5, marginTop: 6, lineHeight: 1.5 }}>
                      Outstanding work reaching the finish line. All milestone checkpoints unlocked!
                    </p>
                  )}
                </div>
              ) : isGoalCompleted ? (
                <div
                  style={{
                    background: 'rgba(63, 207, 142, 0.1)',
                    border: '1.5px solid #3fcf8e',
                    borderRadius: 14,
                    padding: 'clamp(14px, 3vw, 24px) clamp(12px, 2.8vw, 18px)',
                    textAlign: 'center',
                  }}
                >
                  <FiCheckCircle style={{ fontSize: 28, color: '#3fcf8e', marginBottom: 8 }} />
                  <h4 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: '#3fcf8e' }}>Goal Completed! 🎉</h4>
                  <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 6, lineHeight: 1.5 }}>
                    The target has been achieved and this goal has concluded.
                  </p>
                </div>
              ) : (
                <>
                  {/* Quick 4-button touch grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: 8,
                      marginBottom: 14,
                    }}
                  >
                    {[1, 5, 10, 25].map(inc => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => handleLog(inc)}
                        disabled={logging}
                        style={{
                          padding: '8px 4px',
                          background: 'var(--bg)',
                          border: '1.5px solid var(--line)',
                          borderRadius: 10,
                          color: 'var(--ink)',
                          fontSize: 13,
                          fontWeight: 800,
                          cursor: 'pointer',
                          minHeight: 46,
                          textAlign: 'center',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          lineHeight: 1.2,
                        }}
                      >
                        <span>+{inc}</span>
                        <span style={{ fontSize: 10, color: 'var(--ink-muted)', fontWeight: 600 }}>{goal.unit}</span>
                      </button>
                    ))}
                  </div>

                  {/* Custom Amount Form */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>
                        Custom Amount ({goal.unit})
                      </label>
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        placeholder="e.g. 15"
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        disabled={logging}
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          borderRadius: 10,
                          border: '1.5px solid var(--line)',
                          background: 'var(--bg)',
                          color: 'var(--ink)',
                          fontSize: 'var(--text-body)',
                          outline: 'none',
                          minHeight: 44,
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>
                        Note / Reflection (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Morning sprint in the park"
                        value={note}
                        onChange={e => setNote(e.target.value)}
                        disabled={logging}
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          borderRadius: 10,
                          border: '1.5px solid var(--line)',
                          background: 'var(--bg)',
                          color: 'var(--ink)',
                          fontSize: 'var(--text-body)',
                          outline: 'none',
                          minHeight: 44,
                        }}
                      />
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={() => handleLog()}
                      disabled={logging || !amount || Number(amount) <= 0}
                      style={{
                        background: 'var(--brand)',
                        color: '#fff',
                        border: 'none',
                        padding: '13px',
                        borderRadius: 12,
                        fontWeight: 800,
                        fontSize: 'var(--text-body)',
                        cursor: logging || !amount ? 'not-allowed' : 'pointer',
                        opacity: logging || !amount ? 0.6 : 1,
                        boxShadow: '0 4px 14px var(--neon-glow)',
                        marginTop: 4,
                        minHeight: 46,
                      }}
                    >
                      {logging ? 'Recording...' : 'Log Progress'}
                    </motion.button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Activity Log Feed */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: 'clamp(18px, 3vw, 26px)',
            }}
          >
            <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, marginBottom: 4, color: 'var(--ink)' }}>
              Activity History
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginBottom: 16 }}>
              Recent progress and milestones achieved.
            </p>

            <div style={{ maxHeight: 340, overflowY: 'auto', display: 'grid', gap: 8 }}>
              {(!goal.log || goal.log.length === 0) ? (
                <div style={{ textAlign: 'center', padding: '36px 0', color: 'var(--ink-muted)', fontSize: 13.5 }}>
                  No progress logged yet. Make your first entry above!
                </div>
              ) : (
                [...goal.log].reverse().map((entry, idx) => {
                  const canManage =
                    (((entry.userId && entry.userId === currentUserId) ||
                      (entry.username && entry.username === currentUsername) ||
                      isCreator) &&
                      !isGoalEnded);
                  return (
                    <div
                      key={entry._id || idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        background: 'var(--bg)',
                        borderRadius: 10,
                        border: '1px solid var(--line)',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ flex: '1 1 180px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 13.5 }}>
                          +{entry.amount} {goal.unit}
                          {entry.username && (
                            <button
                              type="button"
                              onClick={() => openUserProfile(entry.username!)}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontSize: 11.5,
                                color: 'var(--brand)',
                                marginLeft: 6,
                                cursor: 'pointer',
                                fontWeight: 700,
                                textDecoration: 'underline',
                                textUnderlineOffset: 2,
                              }}
                            >
                              @{entry.username}
                            </button>
                          )}
                        </div>
                        {entry.note && (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2, wordBreak: 'break-word' }}>
                            {entry.note}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                          {formatDate(entry.date)}
                        </span>

                        {canManage && (
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              title="Edit log entry"
                              onClick={() =>
                                setEditingLog({
                                  _id: entry._id || '',
                                  amount: String(entry.amount),
                                  note: entry.note || '',
                                })
                              }
                              style={{
                                background: 'var(--surface-raised)',
                                border: '1px solid var(--line)',
                                color: 'var(--brand)',
                                borderRadius: 6,
                                padding: '5px 7px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                              }}
                            >
                              <FiEdit2 />
                            </button>
                            <button
                              type="button"
                              title="Delete log entry"
                              disabled={deletingLogId === entry._id}
                              onClick={() => handleDeleteLog(entry._id)}
                              style={{
                                background: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: '#ef4444',
                                borderRadius: 6,
                                padding: '5px 7px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                              }}
                            >
                              <FiTrash2 />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>


        {/* ── Checkpoints & Rewards Grid (1 to 3 columns responsively) ── */}
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 20,
            padding: 'clamp(18px, 3vw, 26px)',
            marginBottom: 28,
          }}
        >
          <div style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: 'clamp(17px, 3vw, 20px)', fontWeight: 800, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FiGift style={{ fontSize: 20, color: 'var(--brand)' }} />
              <span>Checkpoints & Rewards ({numCheckpoints} Milestones)</span>
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 4 }}>
              As you log progress towards your target, checkpoints automatically unlock and reveal your designated rewards.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))',
              gap: 12,
            }}
          >
            {checkpointsList.map(cp => (
              <div
                key={cp.index}
                style={{
                  background: cp.isReached ? 'rgba(63, 207, 142, 0.08)' : 'var(--bg)',
                  borderRadius: 14,
                  padding: '14px 16px',
                  border: `1.5px solid ${cp.isReached ? '#3fcf8e' : 'var(--line)'}`,
                  position: 'relative',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '2px 9px',
                      borderRadius: 12,
                      background: cp.isReached ? '#3fcf8e' : 'var(--line)',
                      color: cp.isReached ? '#fff' : 'var(--ink-muted)',
                    }}
                  >
                    Checkpoint {cp.index}
                  </span>

                  <span style={{ fontSize: 12.5, fontWeight: 700, color: cp.isReached ? '#3fcf8e' : 'var(--ink)' }}>
                    {cp.value} {goal.unit}
                  </span>
                </div>

                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink)', marginBottom: 4, wordBreak: 'break-word' }}>
                  {cp.reward}
                </div>

                <div style={{ fontSize: 11.5, color: cp.isReached ? '#3fcf8e' : 'var(--ink-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                  {cp.isReached ? (
                    <>
                      <FiCheckCircle style={{ fontSize: 13 }} />
                      <span>Unlocked! Enjoy your reward</span>
                    </>
                  ) : (
                    <>
                      <FiLock style={{ fontSize: 12 }} />
                      <span>Needs {(Math.max(0, cp.value - displayProgress)).toFixed(1)} {goal.unit} more</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Collaborative Team Members ── */}
        {goal.goalType === 'collaborative' && (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: 'clamp(18px, 3vw, 26px)',
              marginBottom: 28,
            }}
          >
            <div style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: 'clamp(17px, 3vw, 20px)', fontWeight: 800, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <FiUsers style={{ fontSize: 20, color: 'var(--brand)' }} />
                <span>Collaborative Team Members</span>
              </h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 4 }}>
                All active members contribute together to reach the target of {goal.target} {goal.unit}.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                gap: 12,
              }}
            >
              {activeMembers.map(m => {
                const u = m.user;
                const isMe = m.auth0Id === currentUserId;
                return (
                  <div
                    key={m._id}
                    onClick={() => u?.username && openUserProfile(u.username)}
                    style={{
                      background: 'var(--bg)',
                      borderRadius: 14,
                      padding: '14px 16px',
                      border: '1px solid var(--line)',
                      cursor: u?.username ? 'pointer' : 'default',
                      transition: 'border-color 0.2s',
                    }}
                    title={u?.username ? `View @${u.username}'s profile` : ''}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 'var(--text-body)' }}>
                        {u?.name || 'Member'} {isMe && '(You)'}
                      </span>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 12,
                          background: m.role === 'creator' ? 'var(--brand-soft)' : 'var(--surface)',
                          color: m.role === 'creator' ? 'var(--brand)' : 'var(--ink-muted)',
                        }}
                      >
                        {m.role}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--brand)', marginBottom: 6, textDecoration: 'underline', textUnderlineOffset: 2 }}>
                      @{u?.username || 'member'}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      Contributed: <strong style={{ color: 'var(--ink)' }}>{m.progress} {goal.unit}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Creator Invites & Requests Management ── */}
        {isCreator && goal.goalType !== 'personal' && (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: 'clamp(18px, 3vw, 26px)',
              marginBottom: 28,
              display: 'grid',
              gap: 18,
            }}
          >
            <div>
              <h2 style={{ fontSize: 'clamp(17px, 3vw, 20px)', fontWeight: 800, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <FiShield style={{ fontSize: 20, color: 'var(--brand)' }} />
                <span>Goal Admin & Member Invitations</span>
              </h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 4 }}>
                Invite users by their unique username (@username) or approve incoming join requests.
              </p>
            </div>

            <form onSubmit={handleInviteUser} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1 1 220px' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--ink-muted)',
                    fontWeight: 700,
                  }}
                >
                  @
                </span>
                <input
                  type="text"
                  placeholder="Enter unique username to invite..."
                  value={inviteUsername}
                  onChange={e => setInviteUsername(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px 11px 34px',
                    borderRadius: 12,
                    border: '1.5px solid var(--line)',
                    background: 'var(--bg)',
                    color: 'var(--ink)',
                    fontSize: 'var(--text-body)',
                    outline: 'none',
                    minHeight: 44,
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={inviting || !inviteUsername.trim()}
                style={{
                  background: 'var(--brand)',
                  color: '#fff',
                  border: 'none',
                  padding: '11px 20px',
                  borderRadius: 12,
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: inviting ? 'not-allowed' : 'pointer',
                  opacity: inviting ? 0.7 : 1,
                  minHeight: 44,
                  whiteSpace: 'nowrap',
                }}
              >
                {inviting ? 'Sending...' : 'Send Invite'}
              </button>
            </form>

            {inviteMsg && (
              <div style={{ fontSize: 13, color: 'var(--brand)', fontWeight: 600 }}>
                {inviteMsg}
              </div>
            )}

            {pendingRequests.length > 0 && (
              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
                <h3 style={{ fontSize: 'var(--text-body)', fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                  Pending Join Requests ({pendingRequests.length})
                </h3>
                <div style={{ display: 'grid', gap: 8 }}>
                  {pendingRequests.map(req => (
                    <div
                      key={req._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'var(--bg)',
                        padding: '10px 14px',
                        borderRadius: 12,
                        border: '1px solid var(--line)',
                        flexWrap: 'wrap',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 13.5 }}>
                          {req.user?.name || 'User'}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--brand)' }}>
                          @{req.user?.username || 'user'}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => handleMemberAction(req._id, 'accept')}
                          style={{
                            background: '#3fcf8e',
                            color: '#fff',
                            border: 'none',
                            padding: '6px 14px',
                            borderRadius: 8,
                            fontWeight: 700,
                            fontSize: 12.5,
                            cursor: 'pointer',
                            minHeight: 36,
                          }}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMemberAction(req._id, 'reject')}
                          style={{
                            background: 'transparent',
                            color: 'var(--ink-muted)',
                            border: '1px solid var(--line)',
                            padding: '6px 12px',
                            borderRadius: 8,
                            fontWeight: 600,
                            fontSize: 12.5,
                            cursor: 'pointer',
                            minHeight: 36,
                          }}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

              </div>

      {/* ── Right Sidebar Column (Leaderboards & Standings) ── */}
      <aside className="goal-sidebar-col">
        <div className="goal-sidebar-sticky">
          {/* ── Universal Leaderboard Card (Always on Screen) ── */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: '20px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 10,
                      background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 'var(--text-h3)',
                      boxShadow: '0 3px 12px rgba(245, 158, 11, 0.4)',
                    }}
                  >
                    <FiAward />
                  </span>
                  <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)', margin: 0 }}>
                    Leaderboard
                  </h3>
                </div>
                <p style={{ color: 'var(--ink-muted)', fontSize: 12, margin: '4px 0 0' }}>
                  {goal.goalType === 'competitive'
                    ? 'Live competitor rankings'
                    : goal.goalType === 'collaborative'
                    ? 'Team member contributions'
                    : goal.goalType === 'open'
                    ? 'Open community rankings'
                    : 'Personal journey & milestones'}
                </p>
              </div>

              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: 12,
                  background: 'var(--brand-soft)',
                  color: 'var(--brand)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: '#3fcf8e',
                    boxShadow: '0 0 6px #3fcf8e',
                  }}
                />
                {effectiveRankings.length}{' '}
                {goal.goalType === 'competitive'
                  ? (effectiveRankings.length === 1 ? 'Racer' : 'Racers')
                  : goal.goalType === 'collaborative'
                  ? (effectiveRankings.length === 1 ? 'Member' : 'Members')
                  : goal.goalType === 'open'
                  ? (effectiveRankings.length === 1 ? 'Participant' : 'Participants')
                  : 'Solo Pace'}
              </span>
            </div>

            {/* Your Standing Spotlight Card */}
            {myRankIndex !== -1 && (
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.12), rgba(20, 184, 166, 0.14))',
                  border: '1.5px solid var(--brand)',
                  borderRadius: 14,
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Your Standing
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 900,
                      color: '#fff',
                      background: 'var(--brand)',
                      padding: '2px 8px',
                      borderRadius: 8,
                    }}
                  >
                    #{myRankIndex + 1} of {effectiveRankings.length}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: 'var(--text-h2)', fontWeight: 800, color: 'var(--ink)' }}>
                    {displayProgress} <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{goal.unit}</span>
                  </span>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brand)' }}>
                    {pct}% of target
                  </span>
                </div>

                <p style={{ fontSize: 11.5, color: 'var(--ink-muted)', margin: 0, lineHeight: 1.4 }}>
                  {goal.goalType === 'personal' ? (
                    <span style={{ color: '#3fcf8e', fontWeight: 600 }}>
                      🌟 {checkpointsList.filter(c => c.isReached).length} of {numCheckpoints} checkpoints unlocked! {Math.max(0, goal.target - displayProgress).toFixed(1)} {goal.unit} remaining.
                    </span>
                  ) : myRankIndex === 0 && effectiveRankings.length > 1 ? (
                    <span style={{ color: '#ffd166', fontWeight: 700 }}>
                      👑 You are leading in 1st place! Keep the pace!
                    </span>
                  ) : myRankIndex > 0 && effectiveRankings[0] ? (
                    <span>
                      🔥 {(effectiveRankings[0].progress - displayProgress).toFixed(1)} {goal.unit} behind #1 ({effectiveRankings[0].name})
                    </span>
                  ) : (
                    <span>
                      🎯 Log progress regularly to advance up the leaderboard!
                    </span>
                  )}
                </p>
              </div>
            )}

            {/* Top 3 Podium Highlights */}
            {top3.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  Podium Leaders
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                  {top3.map((r, idx) => {
                    const isMe = r.userId === currentUserId || (currentUsername && r.username === currentUsername) || r.memberId === 'self';
                    const medalIcons = ['🥇', '🥈', '🥉'];
                    return (
                      <div
                        key={r.memberId || idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: isMe ? 'var(--brand-soft)' : 'var(--bg)',
                          border: `1px solid ${isMe ? 'var(--brand)' : 'var(--line)'}`,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span style={{ fontSize: 17 }}>{medalIcons[idx] || '🎖️'}</span>
                          <div style={{ minWidth: 0 }}>
                            <div
                              onClick={() => r.username && openUserProfile(r.username)}
                              style={{
                                fontWeight: 700,
                                color: 'var(--ink)',
                                fontSize: 13,
                                cursor: r.username ? 'pointer' : 'default',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={`View @${r.username}`}
                            >
                              {r.name} {isMe && '(You)'}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--brand)' }}>
                              @{r.username}
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink)' }}>
                            {r.progress} {goal.unit}
                          </div>
                          <div style={{ fontSize: 10.5, fontWeight: 700, color: r.progress >= goal.target ? '#3fcf8e' : 'var(--brand)' }}>
                            {r.percentage}%
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* All Standings List */}
            {effectiveRankings.length > 1 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  Full Standings ({effectiveRankings.length})
                </div>

                <div
                  style={{
                    maxHeight: 260,
                    overflowY: 'auto',
                    display: 'grid',
                    gap: 6,
                    paddingRight: 4,
                  }}
                >
                  {effectiveRankings.map((r, idx) => {
                    const isMe = r.userId === currentUserId || (currentUsername && r.username === currentUsername) || r.memberId === 'self';
                    return (
                      <div
                        key={r.memberId || idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: isMe ? 'var(--brand-soft)' : 'var(--bg)',
                          border: `1px solid ${isMe ? 'var(--brand)' : 'var(--line)'}`,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              color: 'var(--ink-muted)',
                              minWidth: 20,
                            }}
                          >
                            #{idx + 1}
                          </span>
                          <div
                            onClick={() => r.username && openUserProfile(r.username)}
                            style={{
                              cursor: r.username ? 'pointer' : 'default',
                              fontSize: 12.5,
                              fontWeight: isMe ? 800 : 600,
                              color: 'var(--ink)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {r.name} {isMe && '(You)'}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                          {r.progress >= goal.target && (
                            <span
                              style={{
                                fontSize: 9.5,
                                fontWeight: 800,
                                padding: '1px 5px',
                                borderRadius: 6,
                                background: 'rgba(63, 207, 142, 0.15)',
                                color: '#3fcf8e',
                              }}
                            >
                              Done
                            </span>
                          )}
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)' }}>
                            {r.progress} {goal.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Fast Log button in sidebar */}
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('progress-logger-card');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              style={{
                background: 'var(--brand)',
                color: '#fff',
                border: 'none',
                padding: '11px 14px',
                borderRadius: 12,
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                width: '100%',
                boxShadow: '0 4px 14px var(--neon-glow)',
              }}
            >
              <FiPlusCircle style={{ fontSize: 16 }} />
              <span>Record New Progress</span>
            </button>
          </div>

          {/* ── Journey Overview & Milestone Summary Card ── */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: '18px 20px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.15)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FiTarget style={{ fontSize: 17, color: 'var(--brand)' }} />
                <h3 style={{ fontSize: 'var(--text-body)', fontWeight: 800, color: 'var(--ink)', margin: 0 }}>
                  Journey Overview
                </h3>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: isGoalCompleted ? '#3fcf8e' : 'var(--brand)',
                  background: isGoalCompleted ? 'rgba(63, 207, 142, 0.12)' : 'var(--brand-soft)',
                  padding: '2px 8px',
                  borderRadius: 10,
                }}
              >
                {isGoalCompleted ? 'Completed' : isGoalUpcoming ? 'Upcoming' : isGoalEnded ? 'Ended' : 'In Progress'}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ background: 'var(--bg)', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600 }}>Unlocked</div>
                <div style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: '#3fcf8e', marginTop: 2 }}>
                  {checkpointsList.filter(c => c.isReached).length} / {numCheckpoints}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>Checkpoints</div>
              </div>
              <div style={{ background: 'var(--bg)', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600 }}>Distance Left</div>
                <div style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--brand)', marginTop: 2 }}>
                  {Math.max(0, goal.target - displayProgress).toFixed(1)}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>{goal.unit} remaining</div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>

        {/* Edit Log Modal */}
        <AnimatePresence>
          {editingLog && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.7)',
                backdropFilter: 'blur(5px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 60,
                padding: 16,
              }}
              onClick={() => setEditingLog(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={e => e.stopPropagation()}
                style={{
                  background: 'var(--surface)',
                  border: '1.5px solid var(--line)',
                  borderRadius: 20,
                  padding: '24px 22px',
                  maxWidth: 420,
                  width: '100%',
                  boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FiEdit2 style={{ color: 'var(--brand)', fontSize: 17 }} />
                    <span>Edit Progress Log</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingLog(null)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--ink-muted)',
                      fontSize: 'var(--text-h3)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <FiX />
                  </button>
                </div>

                <form onSubmit={handleSaveEditedLog} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ink)', marginBottom: 5 }}>
                      Amount ({goal.unit}) <span style={{ color: 'var(--brand)' }}>*</span>
                    </label>
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      value={editingLog.amount}
                      onChange={e => setEditingLog({ ...editingLog, amount: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: 10,
                        border: '1.5px solid var(--line)',
                        background: 'var(--bg)',
                        color: 'var(--ink)',
                        fontSize: 'var(--text-body)',
                        outline: 'none',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ink)', marginBottom: 5 }}>
                      Note / Reflection (Optional)
                    </label>
                    <input
                      type="text"
                      value={editingLog.note}
                      onChange={e => setEditingLog({ ...editingLog, note: e.target.value })}
                      placeholder="e.g. Corrected progress amount"
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: 10,
                        border: '1.5px solid var(--line)',
                        background: 'var(--bg)',
                        color: 'var(--ink)',
                        fontSize: 'var(--text-body)',
                        outline: 'none',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                    <button
                      type="submit"
                      disabled={savingLog}
                      style={{
                        flex: 1,
                        background: 'var(--brand)',
                        color: '#fff',
                        border: 'none',
                        padding: '12px',
                        borderRadius: 10,
                        fontWeight: 700,
                        fontSize: 'var(--text-body)',
                        cursor: savingLog ? 'not-allowed' : 'pointer',
                        opacity: savingLog ? 0.7 : 1,
                      }}
                    >
                      {savingLog ? 'Saving...' : 'Update Log'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingLog(null)}
                      style={{
                        background: 'var(--surface-raised)',
                        color: 'var(--ink-muted)',
                        border: '1px solid var(--line)',
                        padding: '12px 18px',
                        borderRadius: 10,
                        fontWeight: 600,
                        fontSize: 'var(--text-body)',
                        cursor: 'pointer',
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* User Profile Inspection Modal */}
        <AnimatePresence>
          {inspectingUsername && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.7)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 65,
                padding: 16,
              }}
              onClick={() => setInspectingUsername(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={e => e.stopPropagation()}
                style={{
                  background: 'var(--surface)',
                  border: '1.5px solid var(--line)',
                  borderRadius: 22,
                  padding: 'clamp(20px, 3.5vw, 28px)',
                  maxWidth: 520,
                  width: '100%',
                  maxHeight: '90vh',
                  overflowY: 'auto',
                  boxShadow: '0 25px 60px rgba(0,0,0,0.6)',
                }}
              >
                {/* Modal Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Connected Participant Profile
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectingUsername(null)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--ink-muted)',
                      fontSize: 'var(--text-h2)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <FiX />
                  </button>
                </div>

                {loadingProfile ? (
                  <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 'var(--text-body)' }}>
                    Loading participant profile...
                  </div>
                ) : inspectedProfile?.error ? (
                  <div style={{ padding: '24px 0', textAlign: 'center', color: '#f87171', fontSize: 'var(--text-body)' }}>
                    {inspectedProfile.error}
                  </div>
                ) : inspectedProfile?.user ? (
                  <div style={{ display: 'grid', gap: 18 }}>
                    {/* User Info Row */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div
                        style={{
                          borderRadius: '50%',
                          padding: 3,
                          background: 'var(--brand-soft)',
                          border: '2px solid var(--brand)',
                          flexShrink: 0,
                        }}
                      >
                        {inspectedProfile.user.customAvatar ? (
                          <Avatar config={inspectedProfile.user.customAvatar} size={56} />
                        ) : inspectedProfile.user.picture ? (
                          <img
                            src={inspectedProfile.user.picture}
                            alt={inspectedProfile.user.name}
                            style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 56,
                              height: 56,
                              borderRadius: '50%',
                              background: 'var(--brand)',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 'var(--text-h2)',
                              fontWeight: 800,
                            }}
                          >
                            {inspectedProfile.user.name?.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)', margin: 0, wordBreak: 'break-word' }}>
                          {inspectedProfile.user.name}
                        </h3>
                        <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--brand)', marginTop: 2 }}>
                          @{inspectedProfile.user.username}
                        </div>
                      </div>
                    </div>

                    {/* Bio */}
                    {inspectedProfile.user.bio && (
                      <p style={{ color: 'var(--ink-muted)', fontSize: 13, margin: 0, lineHeight: 1.5, background: 'var(--bg)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--line)' }}>
                        {inspectedProfile.user.bio}
                      </p>
                    )}

                    {/* Mini Stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'clamp(6px, 1.5vw, 8px)' }}>
                      <div style={{ background: 'var(--bg)', padding: '10px 6px', borderRadius: 10, border: '1px solid var(--line)', textAlign: 'center' }}>
                        <div style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)' }}>
                          {inspectedProfile.stats?.totalGoals || 0}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Total Goals</div>
                      </div>
                      <div style={{ background: 'var(--bg)', padding: '10px 6px', borderRadius: 10, border: '1px solid var(--line)', textAlign: 'center' }}>
                        <div style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: '#3fcf8e' }}>
                          {inspectedProfile.stats?.completedGoals || 0}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Completed</div>
                      </div>
                      <div style={{ background: 'var(--bg)', padding: '10px 6px', borderRadius: 10, border: '1px solid var(--line)', textAlign: 'center' }}>
                        <div style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: '#f59e0b' }}>
                          {inspectedProfile.stats?.activeGoals || 0}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Active</div>
                      </div>
                    </div>

                    {/* Privacy Note */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '12px 14px',
                        background: 'var(--bg)',
                        borderRadius: 12,
                        border: '1px solid var(--line)',
                        color: 'var(--ink-muted)',
                        fontSize: 12.5,
                        lineHeight: 1.4,
                      }}
                    >
                      <FiLock style={{ fontSize: 16, color: 'var(--brand)', flexShrink: 0 }} />
                      <span>Individual goal details & logs are kept private to protect member focus.</span>
                    </div>

                    {/* Full Profile Link */}
                    <div style={{ display: 'flex', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
                      <Link
                        href={`/profile/${encodeURIComponent(inspectedProfile.user.username)}`}
                        style={{
                          flex: '1 1 180px',
                          background: 'var(--brand)',
                          color: '#fff',
                          padding: '11px',
                          borderRadius: 10,
                          textAlign: 'center',
                          fontWeight: 700,
                          fontSize: 13.5,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          minHeight: 44,
                        }}
                      >
                        <span>View Full Profile Page</span>
                        <FiArrowRight style={{ fontSize: 14 }} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setInspectingUsername(null)}
                        style={{
                          background: 'var(--surface-raised)',
                          border: '1px solid var(--line)',
                          color: 'var(--ink-muted)',
                          padding: '11px 18px',
                          borderRadius: 10,
                          fontWeight: 600,
                          fontSize: 13.5,
                          cursor: 'pointer',
                          minHeight: 44,
                        }}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : null}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Extend Deadline Modal (Creator Only, Goal Not Completed) */}
        <AnimatePresence>
          {extendingDeadline && isCreator && !isGoalCompleted && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.75)',
                backdropFilter: 'blur(6px)',
                zIndex: 1000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 'clamp(12px, 3vw, 20px)',
              }}
              onClick={() => setExtendingDeadline(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 14 }}
                transition={{ duration: 0.2 }}
                onClick={e => e.stopPropagation()}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 20,
                  padding: 'clamp(18px, 4vw, 28px)',
                  width: '100%',
                  maxWidth: 460,
                  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: 'var(--brand-soft)',
                        color: 'var(--brand)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 'var(--text-h3)',
                        flexShrink: 0,
                      }}
                    >
                      <FiCalendar />
                    </div>
                    <div>
                      <h3 style={{ fontSize: 'clamp(16px, 4vw, 18px)', fontWeight: 800, color: 'var(--ink)' }}>
                        Extend Goal Deadline
                      </h3>
                      <p style={{ color: 'var(--ink-muted)', fontSize: 12, marginTop: 2 }}>
                        Set a new future deadline date for your participants.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExtendingDeadline(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--ink-muted)',
                      fontSize: 'var(--text-h3)',
                      cursor: 'pointer',
                      padding: 4,
                    }}
                  >
                    <FiX />
                  </button>
                </div>

                {/* Current Deadline Info */}
                <div
                  style={{
                    background: 'var(--bg)',
                    borderRadius: 12,
                    padding: '10px 14px',
                    border: '1px solid var(--line)',
                    marginBottom: 16,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Current Deadline:</span>
                  <strong style={{ fontSize: 13, color: isGoalEnded ? '#f87171' : 'var(--ink)' }}>
                    {formatDate(goal.endDate)} {isGoalEnded && '(Ended)'}
                  </strong>
                </div>

                <form onSubmit={handleSaveExtension} style={{ display: 'grid', gap: 14 }}>
                  {/* Quick Extension Presets */}
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}>
                      Quick Extension Presets:
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        { label: '+7 Days', days: 7 },
                        { label: '+14 Days', days: 14 },
                        { label: '+30 Days', days: 30 },
                        { label: '+60 Days', days: 60 },
                        { label: '+90 Days', days: 90 },
                      ].map(p => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => handleSetExtensionPreset(p.days)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 18,
                            border: '1px solid var(--line)',
                            background: 'var(--surface-raised)',
                            color: 'var(--ink)',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <FiCalendar style={{ fontSize: 11 }} />
                          <span>{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* New Deadline Input */}
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>
                      New Deadline Date <span style={{ color: 'var(--brand)' }}>*</span>
                    </label>
                    <input
                      type="date"
                      value={newEndDate}
                      onChange={e => setNewEndDate(e.target.value)}
                      min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                      required
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: 12,
                        border: '1.5px solid var(--line)',
                        background: 'var(--bg)',
                        color: 'var(--ink)',
                        fontSize: 'var(--text-body)',
                        outline: 'none',
                        minHeight: 46,
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {extensionError && (
                    <div
                      style={{
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: 10,
                        padding: '9px 12px',
                        color: '#f87171',
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {extensionError}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                    <button
                      type="submit"
                      disabled={savingExtension || !newEndDate}
                      style={{
                        flex: 1,
                        background: 'var(--brand)',
                        color: '#fff',
                        border: 'none',
                        padding: '12px',
                        borderRadius: 10,
                        fontWeight: 700,
                        fontSize: 'var(--text-body)',
                        cursor: savingExtension || !newEndDate ? 'not-allowed' : 'pointer',
                        opacity: savingExtension || !newEndDate ? 0.6 : 1,
                        minHeight: 44,
                      }}
                    >
                      {savingExtension ? 'Saving New Deadline...' : 'Confirm Extension'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtendingDeadline(false)}
                      style={{
                        background: 'transparent',
                        border: '1px solid var(--line)',
                        color: 'var(--ink-muted)',
                        padding: '12px 18px',
                        borderRadius: 10,
                        fontWeight: 600,
                        fontSize: 13.5,
                        cursor: 'pointer',
                        minHeight: 44,
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
