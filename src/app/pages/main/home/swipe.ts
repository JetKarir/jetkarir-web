import { Component, input, output, signal } from '@angular/core';

/** How far a card has to be dragged to count, and how long it takes to leave. */
const SWIPE_DISTANCE = 90;
const LEAVE_MS = 240;

/** A card that can be thrown to the left or to the right, with the stamp saying what that does. */
@Component({
  selector: 'app-swipe',
  template: `
    @if (rightLabel()) {
      <span class="stamp stamp--yes" [class.is-on]="dragX() > 35" aria-hidden="true">{{ rightLabel() }}</span>
    }
    <span class="stamp stamp--no" [class.is-on]="rightLabel() ? dragX() < -35 : dragX() < -35 || dragX() > 35" aria-hidden="true">SKIP</span>
    <ng-content />
  `,
  host: {
    '[class.is-dragging]': 'dragging()',
    '[style.transform]': "'translateX(' + dragX() + 'px) rotate(' + dragX() / 45 + 'deg)'",
    '[style.opacity]': 'leaving() ? 0 : 1',
    '(pointerdown)': 'pointerDown($event)',
    '(pointermove)': 'pointerMove($event)',
    '(pointerup)': 'pointerUp()',
    '(pointercancel)': 'pointerCancel()',
  },
  styles: `
    :host {
      position: relative;
      display: block;
      min-height: 0;
      cursor: grab;
      touch-action: pan-y;
      user-select: none;
      transition: transform 240ms ease, opacity 200ms ease;
      animation: card-drop-in 420ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
    }

    :host.is-dragging {
      cursor: grabbing;
      transition: none;
    }

    @keyframes card-drop-in {
      from {
        opacity: 0;
        transform: translateY(-3rem) scale(0.985);
      }
    }

    .stamp {
      position: absolute;
      top: 6rem;
      z-index: 30;
      padding: 0.5rem 1rem;
      border: 2px solid currentColor;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.95);
      font-size: 1.25rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      pointer-events: none;
      opacity: 0;
      transition: opacity 150ms ease;
    }

    .stamp.is-on {
      opacity: 1;
    }

    .stamp--yes {
      left: 1.5rem;
      transform: rotate(-6deg);
      color: #047857;
    }

    .stamp--no {
      right: 1.5rem;
      transform: rotate(6deg);
      color: #b91c1c;
    }
  `,
})
export class Swipe {
  /** What throwing it to the right does; empty when both sides skip. */
  rightLabel = input('');
  disabled = input(false);
  left = output<void>();
  right = output<void>();

  dragX = signal(0);
  dragging = signal(false);
  leaving = signal(false);
  private start: { x: number; y: number } | null = null;

  pointerDown(event: PointerEvent) {
    // links, buttons and videos on the card keep working
    if (this.leaving() || this.disabled() || event.button !== 0 || (event.target as Element).closest('a, button, video, input, textarea, [role=menu]')) return;
    this.start = { x: event.clientX, y: event.clientY };
    this.dragging.set(true);
    // a synthetic pointer cannot be captured
    try {
      (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    } catch {
      /* the drag still works while the pointer stays on the card */
    }
  }

  pointerMove(event: PointerEvent) {
    if (!this.start) return;
    const dx = event.clientX - this.start.x;
    // a mostly vertical move is a scroll
    if (Math.abs(event.clientY - this.start.y) > Math.abs(dx) && Math.abs(dx) < 16) return;
    this.dragX.set(Math.max(-360, Math.min(360, dx)));
  }

  pointerUp() {
    if (!this.start) return;
    this.start = null;
    this.dragging.set(false);
    const x = this.dragX();
    if (Math.abs(x) < SWIPE_DISTANCE) {
      this.dragX.set(0);
      return;
    }
    this.leaving.set(true);
    this.dragX.set(Math.sign(x) * window.innerWidth);
    setTimeout(() => {
      (x > 0 ? this.right : this.left).emit();
      // if the card is still here, the action did not go through: it comes back
      this.reset();
    }, LEAVE_MS);
  }

  pointerCancel() {
    this.start = null;
    this.reset();
  }

  private reset() {
    this.dragging.set(false);
    this.leaving.set(false);
    this.dragX.set(0);
  }
}
