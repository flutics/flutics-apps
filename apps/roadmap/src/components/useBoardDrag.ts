import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { IssueRow, IssueStatus } from '../data/model';

/** Where a card would land: a column, above the card `before` (null for the end). */
export type DropTarget = { status: IssueStatus; before: string | null };

const EDGE = 48;
const edgeStep = (at: number, from: number, to: number) => (at < from + EDGE ? -14 : at > to - EDGE ? 14 : 0);

/** Sort position that places a card above `before` among the other cards of a column. */
export function dropPosition(column: Pick<IssueRow, 'id' | 'position'>[], before: string | null): number | null {
  const at = before ? column.findIndex((i) => i.id === before) : column.length;
  const prev = column[at - 1];
  const next = column[at];
  // shortcut: midpoints run out after ~50 drops into the same gap; renumber the column if that happens.
  if (prev && next) return (prev.position + next.position) / 2;
  if (prev) return prev.position + 1;
  return next ? next.position - 1 : null;
}

function targetAt(x: number, y: number, dragged: string): DropTarget | null {
  const column = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-status]');
  if (!column) return null;
  const below = [...column.querySelectorAll<HTMLElement>('[data-issue]')].find((card) => {
    const box = card.getBoundingClientRect();
    return card.dataset.issue !== dragged && y < box.top + box.height / 2;
  });
  return { status: column.dataset.status as IssueStatus, before: below?.dataset.issue ?? null };
}

/**
 * Pointer-based drag and drop (native HTML drag is unreliable on touch screens). A mouse drags the
 * whole card; touch and pen drag by `[data-drag-handle]`, so swiping a card still scrolls.
 */
export function useBoardDrag(onDrop: (issue: IssueRow, target: DropTarget) => void) {
  const scroller = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ issue: IssueRow; x: number; y: number; target: DropTarget | null } | null>(null);
  const stop = useRef<() => void>(() => {});
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => () => stop.current(), []);

  const start = (down: ReactPointerEvent, issue: IssueRow) => {
    if (down.button !== 0) return;
    if (down.pointerType !== 'mouse' && !(down.target as Element).closest('[data-drag-handle]')) return;
    stop.current();
    let point = { x: down.clientX, y: down.clientY };
    let active = false;
    let frame = 0;
    const update = () => setDrag({ issue, ...point, target: targetAt(point.x, point.y, issue.id) });
    const autoScroll = () => {
      const box = scroller.current?.getBoundingClientRect();
      const dx = box ? edgeStep(point.x, box.left, box.right) : 0;
      const dy = edgeStep(point.y, 0, window.innerHeight);
      if (dx) scroller.current!.scrollLeft += dx;
      if (dy) window.scrollBy(0, dy);
      if (dx || dy) update();
      frame = requestAnimationFrame(autoScroll);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      point = { x: e.clientX, y: e.clientY };
      if (!active) {
        if (Math.hypot(point.x - down.clientX, point.y - down.clientY) < 6) return;
        active = true;
        document.body.style.userSelect = 'none';
        frame = requestAnimationFrame(autoScroll);
      }
      update();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      const target = active ? targetAt(e.clientX, e.clientY, issue.id) : null;
      if (active) {
        // The release also fires a click on the card, which would open the issue.
        const swallow = (click: Event) => {
          click.stopPropagation();
          click.preventDefault();
        };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }));
      }
      stop.current();
      if (target) drop.current(issue, target);
    };
    const cancel = () => stop.current();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && stop.current();
    stop.current = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      document.body.style.userSelect = '';
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
  };

  return { drag, start, scroller };
}
