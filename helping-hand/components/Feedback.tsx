'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FiAlertCircle, FiCheckCircle, FiMessageCircle, FiUserCheck, FiUserPlus, FiX } from 'react-icons/fi';
import Avatar, { type AvatarConfig } from './Avatar';
import './feedback.css';

const icons = {
  success: FiCheckCircle,
  error: FiAlertCircle,
  friend_request: FiUserPlus,
  friend_accepted: FiUserCheck,
  message: FiMessageCircle,
};

type Notice = {
  kind: keyof typeof icons;
  title?: string;
  body: string;
  href?: string;
  avatar?: Partial<AvatarConfig> | null;
};
type Toast = Notice & { id: number };
type Question = { action: string; message: string; resolve: (answer: boolean) => void };
type Feedback = {
  showToast: (message: string, tone?: 'success' | 'error') => void;
  pushToast: (notice: Notice) => void;
  confirmAction: (action: string, message: string) => Promise<boolean>;
};

const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback() {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error('FeedbackProvider is missing');
  return value;
}

function ToastCard({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const Icon = icons[toast.kind];
  const duration = toast.kind === 'success' ? 4000 : 6500;

  useEffect(() => {
    if (hover || focus) return;
    const timer = window.setTimeout(() => dismiss(toast.id), duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, dismiss, duration, hover, focus]);

  const content = (
    <>
      {toast.avatar ? <Avatar config={toast.avatar} size={38} glow /> : <i><Icon /></i>}
      <div>
        {toast.title && <strong>{toast.title}</strong>}
        <p>{toast.body}</p>
      </div>
    </>
  );

  return (
    <div
      className="hh-notice"
      data-kind={toast.kind}
      role={toast.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
    >
      {toast.href ? (
        <Link className="hh-notice-body" href={toast.href} onClick={() => dismiss(toast.id)}>
          {content}
        </Link>
      ) : <div className="hh-notice-body">{content}</div>}
      <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}>
        <FiX />
      </button>
    </div>
  );
}

function Confirmation({ question, answer }: { question: Question; answer: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className="hh-question" aria-labelledby="question-title"
      aria-describedby="question-text" onCancel={() => answer(false)}>
      <FiAlertCircle aria-hidden />
      <h2 id="question-title">{question.action}?</h2>
      <p id="question-text">{question.message}</p>
      <div>
        <button type="button" onClick={() => answer(false)}>Cancel</button>
        <button type="button" onClick={() => answer(true)}>{question.action}</button>
      </div>
    </dialog>
  );
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const nextId = useRef(0);
  const dismiss = useCallback((id: number) => {
    setToasts(items => items.filter(item => item.id !== id));
  }, []);

  const value = useMemo<Feedback>(() => {
    function pushToast(notice: Notice) {
      const item = { ...notice, id: ++nextId.current };
      setToasts(items => [item, ...items].slice(0, 3));
    }
    return {
      pushToast,
      showToast: (body, kind = 'success') => pushToast({ body, kind }),
      confirmAction: (action, message) => new Promise(resolve => {
        setQuestion({ action, message, resolve });
      }),
    };
  }, []);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="hh-toast-stack">
        {toasts.map(toast => <ToastCard key={toast.id} toast={toast} dismiss={dismiss} />)}
      </div>
      {question && <Confirmation question={question} answer={ok => {
        setQuestion(null);
        question.resolve(ok);
      }} />}
    </FeedbackContext.Provider>
  );
}
