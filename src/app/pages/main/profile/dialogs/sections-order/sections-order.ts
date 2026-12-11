import { TPipe } from '../../../../../core/i18n/t.pipe';
import { Component, computed, input, model, output } from '@angular/core';
import { CdkDragDrop, CdkDrag, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matDeleteOutline, matEditOutline, matDragIndicatorOutline } from '@ng-icons/material-symbols/outline';
import { OrderedSection, SECTION_LABELS, setSectionVisible } from '../../../../../shared/utils/profile-format';

/**
 * Order and visibility of the profile sections: drag the shown sections to reorder them,
 * trash one to hide it (hidden ones come back through the Add Section dialog). The model keeps every key (shown first).
 */
@Component({
  selector: 'app-sections-order',
  imports: [TPipe, NgIcon, CdkDropList, CdkDrag, CdkDragHandle],
  providers: [provideIcons({ matDeleteOutline, matEditOutline, matDragIndicatorOutline })],
  templateUrl: './sections-order.html',
  styleUrl: './sections-order.scss',
})
export class SectionsOrder<T extends OrderedSection = OrderedSection> {
  sections = model.required<T[]>();
  /** The pencil of a section was clicked. */
  edit = output<string>();

  /** Display name of each section key. */
  labels = input<Record<string, string>>(SECTION_LABELS);
  shown = computed(() => this.sections().filter((s) => s.visible));
  hidden = computed(() => this.sections().filter((s) => !s.visible));

  drop(event: CdkDragDrop<T[]>) {
    const shown = [...this.shown()];
    moveItemInArray(shown, event.previousIndex, event.currentIndex);
    this.sections.set([...shown, ...this.hidden()]);
  }

  setVisible(section: T, visible: boolean) {
    this.sections.set(setSectionVisible(this.sections(), section, visible));
  }
}
