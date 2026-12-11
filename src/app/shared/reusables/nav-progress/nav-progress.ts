import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, NavigationStart, Router } from '@angular/router';
import { filter, map } from 'rxjs';

/** A thin bar on top while the next page is on its way. */
@Component({
  selector: 'app-nav-progress',
  template: `@if (busy()) { <div class="bar" role="progressbar" aria-label="Loading page"></div> }`,
  styles: `
    .bar {
      position: fixed;
      inset: 0 0 auto;
      z-index: 20000;
      height: 3px;
      background: var(--jk-color-yellow, #fdc003);
      transform-origin: left;
      /* a quick navigation ends before the bar shows */
      animation: grow 8s cubic-bezier(0.1, 0.8, 0.2, 1) 0.15s both;
    }
    @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(0.95); } }
  `,
})
export class NavProgress {
  busy = toSignal(
    inject(Router).events.pipe(
      filter((e) => e instanceof NavigationStart || e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError || e instanceof NavigationSkipped),
      map((e) => e instanceof NavigationStart),
    ),
    { initialValue: false },
  );
}
