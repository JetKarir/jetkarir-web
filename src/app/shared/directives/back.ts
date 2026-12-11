import { Location } from '@angular/common';
import { Directive, ElementRef, inject, input } from '@angular/core';
import { Router } from '@angular/router';

/**
 * A back button: returns to wherever the page was opened from. Opened straight from a link,
 * there is nothing to return to, so it goes to the address given (the page above this one).
 */
@Directive({
  selector: '[appBack]',
  host: { '(click)': 'go($event)', '[attr.href]': 'isLink ? appBack() : null' },
})
export class Back {
  appBack = input.required<string>();
  private location = inject(Location);
  private router = inject(Router);
  readonly isLink = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'A';

  go(event: Event) {
    event.preventDefault();
    // the router numbers its navigations from 1, the one that loaded the app
    const state = this.location.getState() as { navigationId?: number; fromBack?: boolean } | null;
    if ((state?.navigationId ?? 1) > 1 && !state?.fromBack) this.location.back();
    // replaced and marked, so the back button of that page does not lead down here again
    else void this.router.navigateByUrl(this.appBack(), { replaceUrl: true, state: { fromBack: true } });
  }
}
