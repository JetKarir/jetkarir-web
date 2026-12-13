import { DestroyRef, Directive, ElementRef, afterNextRender, effect, inject, input, output } from '@angular/core';

/**
 * Says so when the element comes into view, or close to it: a list uses it to fetch its next page
 * before the reader reaches the end. `rearm` is anything that changes when more has been added
 * (the list's length): the element is watched again then, so it fires again if it is still in view.
 */
@Directive({ selector: '[appInView]' })
export class InView {
  inView = output<void>();
  rearm = input<unknown>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer: IntersectionObserver | null = null;
  private gone = false;

  constructor() {
    afterNextRender(() => {
      // not in the browser, or one too old for it: the button next to the element still works
      if (this.gone || typeof IntersectionObserver === 'undefined') return;
      this.observer = new IntersectionObserver((entries) => !this.gone && entries.some((e) => e.isIntersecting) && this.inView.emit(), {
        rootMargin: '0px 0px 400px 0px',
      });
      this.observer.observe(this.host);
    });
    effect(() => {
      this.rearm();
      if (!this.observer) return;
      this.observer.unobserve(this.host);
      this.observer.observe(this.host);
    });
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      this.observer?.disconnect();
    });
  }
}
