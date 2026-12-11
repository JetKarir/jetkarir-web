import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, HostListener, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matPsychologyOutline, matWorkOutline, matApartmentOutline, matStorefrontOutline, matLibraryAddOutline, matCloseOutline, matFolderOutline, matSchoolOutline, matTranslateOutline, matPersonOutline, matRecordVoiceOverOutline, matWorkspacePremiumOutline, matDescriptionOutline } from '@ng-icons/material-symbols/outline';

/**
 * Dialog shell: title bar, scrolling body and a footer slot.
 * Usage: <app-modal title="Edit About" (closed)="..."> body <div modal-footer>buttons</div> </app-modal>
 */
@Component({
  selector: 'app-modal',
  imports: [TPipe, NgIcon],
  providers: [provideIcons({ matWorkOutline, matPsychologyOutline, matApartmentOutline, matStorefrontOutline, matLibraryAddOutline, matCloseOutline, matFolderOutline, matSchoolOutline, matTranslateOutline, matPersonOutline, matRecordVoiceOverOutline, matWorkspacePremiumOutline, matDescriptionOutline })],
  templateUrl: './modal.html',
  styleUrl: './modal.scss',
})
export class Modal {
  title = input.required<string>();
  /** Optional description under the title and an icon tile before it (profile dialogs). */
  subtitle = input('');
  icon = input('');
  width = input('560px');
  /** No divider under the title, roomier padding and a blurred backdrop. */
  plain = input(false);
  closed = output<void>();

  /** Clicking the dim backdrop (not the dialog) closes it. A handler must not return false: Angular would then preventDefault and block focusing inputs. */
  onBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closed.emit();
  }
}
