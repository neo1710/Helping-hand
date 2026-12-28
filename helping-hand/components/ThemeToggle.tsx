'use client';
import { useState, useEffect } from 'react';
import { FiSun, FiMoon } from 'react-icons/fi';

interface ThemeToggleProps {
  variant?: 'button' | 'menu-item';
  className?: string;
  onThemeChange?: (theme: 'dark' | 'light') => void;
}

export default function ThemeToggle({ variant = 'button', className = '', onThemeChange }: ThemeToggleProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const updateTheme = (newTheme: 'dark' | 'light') => {
    setTheme(newTheme);
    try {
      localStorage.setItem('hh-theme', newTheme);
      document.documentElement.setAttribute('data-theme', newTheme);
      window.dispatchEvent(new Event('theme-change'));
      onThemeChange?.(newTheme);
    } catch {}
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem('hh-theme') as 'dark' | 'light' | null;
      if (stored) {
        setTheme(stored);
        document.documentElement.setAttribute('data-theme', stored);
      }
    } catch {}

    const handleSync = () => {
      try {
        const current = (localStorage.getItem('hh-theme') as 'dark' | 'light') || 'dark';
        setTheme(current);
      } catch {}
    };

    window.addEventListener('theme-change', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('theme-change', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    updateTheme(next);
  };

  if (variant === 'menu-item') {
    return (
      <button
        type="button"
        onClick={toggle}
        className={className}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 11px',
          borderRadius: 11,
          background: 'var(--surface-raised)',
          border: '1px solid var(--line)',
          color: 'var(--ink)',
          cursor: 'pointer',
          fontFamily: 'var(--font-sans)',
          fontSize: 'clamp(12px, 3.2vw, 13.5px)',
          fontWeight: 600,
          textAlign: 'left',
          transition: 'all 0.2s ease',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: 8,
              background: theme === 'dark' ? 'rgba(34, 211, 238, 0.14)' : 'rgba(245, 158, 11, 0.14)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {theme === 'dark' ? (
              <FiMoon style={{ fontSize: 13.5, color: '#22d3ee' }} />
            ) : (
              <FiSun style={{ fontSize: 13.5, color: '#f59e0b' }} />
            )}
          </span>
          <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
        </div>

        <span
          style={{
            fontSize: 'clamp(10.5px, 2.6vw, 11.5px)',
            fontWeight: 700,
            padding: '3px 9px',
            borderRadius: 999,
            background: 'var(--brand-soft)',
            color: 'var(--brand)',
            border: '1px solid var(--brand-border)',
            whiteSpace: 'nowrap',
          }}
        >
          {theme === 'dark' ? 'Light' : 'Dark'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={className}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      style={{
        background: 'var(--surface-raised)',
        border: '1px solid var(--line)',
        borderRadius: 999,
        padding: '7px 13px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        color: 'var(--ink-muted)',
        fontSize: 13,
        fontWeight: 600,
        transition: 'all 0.2s ease',
        fontFamily: 'var(--font-sans)',
        minHeight: 38,
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.borderColor = 'var(--brand)';
        (e.currentTarget as HTMLElement).style.color = 'var(--brand)';
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)';
        (e.currentTarget as HTMLElement).style.color = 'var(--ink-muted)';
      }}
    >
      {theme === 'dark' ? (
        <>
          <FiSun style={{ fontSize: 16, color: '#f59e0b' }} />
          <span>Light</span>
        </>
      ) : (
        <>
          <FiMoon style={{ fontSize: 16, color: '#0891b2' }} />
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
