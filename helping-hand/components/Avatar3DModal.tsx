'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiUser, FiMessageCircle } from 'react-icons/fi';
import type { AvatarConfig } from './Avatar';
import { Canvas3DSkeleton } from './Skeleton';

const Avatar3DCanvas = dynamic(() => import('./Avatar3DCanvas'), {
  ssr: false,
  loading: () => (
    <Canvas3DSkeleton height={360} borderRadius={20} label="Loading 3D companion..." />
  ),
});

export interface Avatar3DModalTarget {
  userId?: string;
  username: string;
  name: string;
  bio?: string;
  online?: boolean;
  isFriend?: boolean;
  customAvatar?: Partial<AvatarConfig> | null;
}

export function resolveAvatarConfig(
  customAvatar?: Partial<AvatarConfig> | null,
  fallbackName = 'Hero'
): AvatarConfig {
  return {
    ...customAvatar,
    name: customAvatar?.name || fallbackName,
    tone: customAvatar?.tone || '#06b6d4',
    skin: customAvatar?.skin || '#f0c4a0',
    bodyStyle: customAvatar?.bodyStyle || 'classic',
    eyeStyle: customAvatar?.eyeStyle || 'round',
    faceDetail: customAvatar?.faceDetail || 'none',
    lipColor: customAvatar?.lipColor || 'auto',
    eyeliner: Boolean(customAvatar?.eyeliner),
    blushEnabled: customAvatar?.blushEnabled !== false,
    hairStyle: customAvatar?.hairStyle || 'short',
    hairColor: customAvatar?.hairColor || '#2b2118',
    hairHighlight: customAvatar?.hairHighlight || 'none',
    shoeStyle: customAvatar?.shoeStyle || 'auto',
    eyesColor: customAvatar?.eyesColor || '#1a1a2e',
    headShape: customAvatar?.headShape || 'oval',
    chinStyle: customAvatar?.chinStyle || 'soft',
    noseStyle: customAvatar?.noseStyle || 'button',
    eyebrowStyle: customAvatar?.eyebrowStyle || 'arched',
    clothingStyle: customAvatar?.clothingStyle || 'hoodie',
    outfitColor: customAvatar?.outfitColor || '#1e293b',
    pantsStyle: customAvatar?.pantsStyle || 'joggers',
    pantsColor: customAvatar?.pantsColor || '#0f172a',
    fullOutfit: customAvatar?.fullOutfit || 'none',
    accessory: customAvatar?.accessory || 'none',
    extraAccessory: customAvatar?.extraAccessory || 'none',
    handAccessory: customAvatar?.handAccessory || 'none',
    bagAccessory: customAvatar?.bagAccessory || 'none',
    backGear: customAvatar?.backGear || 'none',
    auraEffect: customAvatar?.auraEffect || 'ring',
    expression: customAvatar?.expression || 'happy',
    defaultPose: customAvatar?.defaultPose || 'Idle',
  };
}

export default function Avatar3DModal({
  target,
  onClose,
}: {
  target: Avatar3DModalTarget | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 10, 14, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              maxHeight: 'calc(100svh - 24px)',
              overflowY: 'auto',
              background: 'var(--surface)',
              border: '1px solid var(--line-strong)',
              borderRadius: 'var(--card-radius)',
              padding: 'var(--card-pad)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h3
                    style={{
                      fontSize: 'var(--text-h3)',
                      fontWeight: 800,
                      color: 'var(--ink)',
                      margin: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {target.name}
                  </h3>
                  {target.online && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#10b981',
                        background: 'rgba(16, 185, 129, 0.14)',
                        padding: '2px 8px',
                        borderRadius: 999,
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: '#10b981',
                        }}
                      />
                      Online
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--brand)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  @{target.username}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close 3D preview"
                style={{
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--line)',
                  color: 'var(--ink)',
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <FiX style={{ fontSize: 15 }} />
              </button>
            </div>

            <div style={{ height: 'clamp(220px, 40svh, 340px)', borderRadius: 16, overflow: 'hidden', flexShrink: 0 }}>
              <Avatar3DCanvas
                config={resolveAvatarConfig(target.customAvatar, target.name)}
                compact
                badgeLabel={target.customAvatar?.name || '3D COMPANION'}
              />
            </div>

            {target.bio && (
              <p
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--ink-muted)',
                  lineHeight: 1.45,
                  margin: 0,
                  background: 'var(--bg)',
                  padding: '8px 11px',
                  borderRadius: 10,
                  border: '1px solid var(--line)',
                }}
              >
                {target.bio}
              </p>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <Link
                href={`/profile/${encodeURIComponent(target.username)}`}
                onClick={onClose}
                style={{
                  flex: 1,
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--line)',
                  color: 'var(--ink)',
                  textDecoration: 'none',
                  padding: '8px 10px',
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: 'var(--text-sm)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  whiteSpace: 'nowrap',
                  minHeight: 34,
                }}
              >
                <FiUser style={{ fontSize: 13, flexShrink: 0 }} />
                <span>View Profile</span>
              </Link>
              {target.isFriend && target.userId && (
                <Link
                  href={`/friends?tab=messages&friend=${encodeURIComponent(target.userId)}`}
                  onClick={onClose}
                  style={{
                    flex: 1,
                    background: 'var(--brand-gradient)',
                    color: '#fff',
                    textDecoration: 'none',
                    padding: '8px 10px',
                    borderRadius: 10,
                    fontWeight: 700,
                    fontSize: 'var(--text-sm)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    whiteSpace: 'nowrap',
                    minHeight: 34,
                  }}
                >
                  <FiMessageCircle style={{ fontSize: 13, flexShrink: 0 }} />
                  <span>Message</span>
                </Link>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
