import { Directive, computed, inject, input } from '@angular/core';
import { DetailDialogService, DetailKind } from '../../../core/services/main/detail/detail-dialog.service';

/**
 * A link to a job or a post that opens it in the pop-up. The address stays on the link,
 * so opening it in a new tab still gives the full page.
 */
@Directive({
  selector: 'a[appDetail]',
  host: { '[attr.href]': 'href()', '(click)': 'open($event)' },
})
export class OpenDetail {
  private dialog = inject(DetailDialogService);

  appDetail = input.required<DetailKind>();
  detailId = input.required<string>();
  href = computed(() => `/${this.appDetail()}s/${this.detailId()}`);

  open(event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    this.dialog.open(this.appDetail(), this.detailId());
  }
}
