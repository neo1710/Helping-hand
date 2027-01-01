'use client';

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { FiCheck, FiChevronDown } from 'react-icons/fi';
import './dropdown.css';

type Props = {
  label: string;
  value: string;
  options: readonly (string | { id: string; label: string })[];
  onChange: (value: string) => void;
  icon?: React.ReactNode;
};

export default function Dropdown({ label, value, options, onChange, icon }: Props) {
  const items = options.map(item => typeof item === 'string' ? { id: item, label: item } : item);
  const selected = items.findIndex(item => item.id === value);
  const [active, setActive] = useState(-1);
  const open = active >= 0;
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef({ text: '', time: 0 });
  const id = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current!;
    const menu = list.current!;
    function position() {
      const box = button.getBoundingClientRect();
      const below = window.innerHeight - box.bottom - 14;
      const above = box.top - 14;
      const up = below < 260 && above > below;
      const width = Math.min(Math.max(170, box.width), window.innerWidth - 16);
      Object.assign(menu.style, {
        width: width + 'px',
        left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)) + 'px',
        maxHeight: Math.min(300, up ? above : below) + 'px',
        top: up ? 'auto' : box.bottom + 6 + 'px',
        bottom: up ? window.innerHeight - box.top + 6 + 'px' : 'auto',
      });
    }
    function outside(event: PointerEvent) {
      if (!menu.contains(event.target as Node) && !button.contains(event.target as Node)) setActive(-1);
    }
    position();
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function choose(index: number) {
    setActive(-1);
    trigger.current?.focus({ preventScroll: true });
    onChange(items[index].id);
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === 'Tab') {
      setActive(-1);
      return;
    }
    if (key === 'Escape' && open) setActive(-1);
    else if (key === 'Home') setActive(0);
    else if (key === 'End') setActive(items.length - 1);
    else if (key === 'ArrowUp' || key === 'ArrowDown') {
      const step = key === 'ArrowUp' ? -1 : 1;
      setActive(open ? (active + step + items.length) % items.length : Math.max(0, selected));
    } else if (key === 'Enter' || key === ' ') {
      if (open) choose(active);
      else setActive(Math.max(0, selected));
    } else if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const now = Date.now();
      const text = (now - search.current.time < 600 ? search.current.text : '') + key.toLowerCase();
      search.current = { text, time: now };
      const match = items.findIndex(item => item.label.toLowerCase().startsWith(text));
      if (match >= 0) setActive(match);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <>
      <button type="button" className="hh-choice" ref={trigger} role="combobox"
        aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + '-' + active : undefined}
        onKeyDown={keyDown} onBlur={() => setActive(-1)}
        onClick={() => setActive(open ? -1 : Math.max(0, selected))}>
        {icon}<span>{items[selected]?.label ?? value}</span><FiChevronDown />
      </button>
      {open && createPortal(
        <div className="hh-options" ref={list} id={id} role="listbox" aria-label={label}
          onMouseDown={event => event.preventDefault()}>
          {items.map((item, index) => (
            <div key={item.id} id={id + '-' + index} role="option" aria-selected={item.id === value}
              data-active={active === index} onClick={() => choose(index)}>
              {item.label}{item.id === value && <FiCheck />}
            </div>
          ))}
        </div>, document.body)}
    </>
  );
}
