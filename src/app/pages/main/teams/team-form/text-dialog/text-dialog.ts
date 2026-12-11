import { Component, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCheckOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../../../core/i18n/t.pipe';
import { Modal } from '../../../../../shared/reusables/modal/modal';

/** One textarea in a dialog: the team's About text, or a list with one entry per line. */
@Component({
  selector: 'app-text-dialog',
  imports: [TPipe, Modal, NgIcon],
  providers: [provideIcons({ matCheckOutline })],
  template: `
    <app-modal [title]="title()" [subtitle]="subtitle()" [icon]="icon()" width="560px" (closed)="closed.emit()">
      <div class="pf-field">
        <label class="pf-label pf-label--caps" for="text-dialog-field">{{ label() | t }}</label>
        <textarea
          id="text-dialog-field"
          class="pf-textarea"
          rows="6"
          [placeholder]="placeholder() | t"
          [value]="draft()"
          (input)="draft.set($any($event.target).value)"
        ></textarea>
      </div>
      <div modal-footer style="display: contents">
        <button type="button" class="pf-btn pf-btn--ghost" (click)="closed.emit()">{{ 'Cancel' | t }}</button>
        <button type="button" class="pf-btn pf-btn--yellow" (click)="saved.emit(draft())">
          <ng-icon name="matCheckOutline" size="16px" /> {{ saveLabel() | t }}
        </button>
      </div>
    </app-modal>
  `,
})
export class TextDialog {
  title = input.required<string>();
  subtitle = input('');
  icon = input('');
  label = input.required<string>();
  placeholder = input('');
  saveLabel = input('Save');
  value = input('');

  saved = output<string>();
  closed = output<void>();

  draft = signal('');

  ngOnInit() {
    this.draft.set(this.value());
  }
}
