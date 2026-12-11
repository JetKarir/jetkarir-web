import { TPipe } from '../../../core/i18n/t.pipe';
import {
  Component,
  ElementRef,
  HostListener,
  computed,
  forwardRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCheckOutline, matKeyboardArrowDownOutline, matSearchOutline } from '@ng-icons/material-symbols/outline';

export interface SelectOption {
  value: string;
  label: string;
}

/** Lists longer than this get a search box unless `searchable` says otherwise. */
const AUTO_SEARCH_FROM = 12;
const PANEL_MAX_HEIGHT = 280;
const MIN_PANEL_WIDTH = 140;

/**
 * The one dropdown of the app: a styled trigger with a fixed chevron, an option panel
 * that is not clipped by dialogs, keyboard control, and a search box for long lists.
 * Works with reactive forms (formControlName) or with [(value)].
 */
@Component({
  selector: 'app-select',
  imports: [TPipe, NgIcon],
  providers: [
    provideIcons({ matCheckOutline, matKeyboardArrowDownOutline, matSearchOutline }),
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Select), multi: true },
  ],
  templateUrl: './select.html',
  styleUrl: './select.scss',
})
export class Select implements ControlValueAccessor {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  options = input.required<SelectOption[]>();
  value = model('');
  placeholder = input('Pilih…');
  /** undefined: a search box appears for long lists. */
  searchable = input<boolean | undefined>(undefined);
  /** What is typed in the search box can be picked even when it is not in the list. */
  allowCustom = input(false);
  /** The caller searches: `options` is shown as given and `searched` reports what is typed. */
  external = input(false);
  /** The trigger's text, for a value that may not be among the current options. */
  selectedText = input('');
  searched = output<string>();
  /** Shows a first row that clears the choice. */
  clearable = input(false);
  inputId = input<string | null>(null);
  invalid = input(false);
  changed = output<string>();

  open = signal(false);
  query = signal('');
  active = signal(0);
  disabled = signal(false);
  panelStyle = signal<Record<string, string>>({});

  private trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private search = viewChild<ElementRef<HTMLInputElement>>('search');
  private panel = viewChild<ElementRef<HTMLElement>>('panel');

  hasSearch = computed(() => this.allowCustom() || (this.searchable() ?? this.options().length > AUTO_SEARCH_FROM));
  selectedLabel = computed(
    () => this.selectedText() || (this.options().find((o) => o.value === this.value())?.label ?? (this.allowCustom() ? this.value() : '')),
  );

  /** Rows of the panel: the optional "clear" row, then the options matching the search. */
  rows = computed<SelectOption[]>(() => {
    const typed = this.query().trim();
    const q = typed.toLowerCase();
    const list = q && !this.external() ? this.options().filter((o) => o.label.toLowerCase().includes(q)) : this.options();
    if (this.allowCustom() && q && !list.some((o) => o.label.toLowerCase() === q)) return [...list, { value: typed, label: typed }];
    return this.clearable() && !q ? [{ value: '', label: this.placeholder() }, ...list] : list;
  });

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null) {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void) {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean) {
    this.disabled.set(disabled);
  }

  toggle() {
    if (this.disabled()) return;
    this.open() ? this.close() : this.openPanel();
  }

  private openPanel() {
    this.query.set('');
    if (this.external()) this.searched.emit('');
    const index = this.rows().findIndex((o) => o.value === this.value());
    this.active.set(Math.max(index, 0));
    this.place();
    this.open.set(true);
    window.addEventListener('scroll', this.onViewportChange, true);
    window.addEventListener('resize', this.onViewportChange);
    // wait for the panel to render, then focus the search box (or the list) and show the selection
    setTimeout(() => {
      (this.search()?.nativeElement ?? this.panel()?.nativeElement)?.focus();
      this.scrollToActive();
    });
  }

  close(focusTrigger = true) {
    if (!this.open()) return;
    this.open.set(false);
    window.removeEventListener('scroll', this.onViewportChange, true);
    window.removeEventListener('resize', this.onViewportChange);
    this.onTouched();
    if (focusTrigger) this.trigger()?.nativeElement.focus();
  }

  pick(option: SelectOption) {
    this.value.set(option.value);
    this.onChange(option.value);
    this.changed.emit(option.value);
    this.close();
  }

  setQuery(value: string) {
    this.query.set(value);
    this.searched.emit(value);
    this.active.set(0);
  }

  onTriggerKey(event: KeyboardEvent) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      if (!this.open()) this.openPanel();
    }
  }

  onPanelKey(event: KeyboardEvent) {
    const last = this.rows().length - 1;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.active.set(Math.min(this.active() + 1, last));
        this.scrollToActive();
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.active.set(Math.max(this.active() - 1, 0));
        this.scrollToActive();
        break;
      case 'Enter': {
        event.preventDefault();
        const option = this.rows()[this.active()];
        if (option) this.pick(option);
        break;
      }
      case 'Escape':
        // keep the Escape from also closing a dialog behind the dropdown
        event.preventDefault();
        event.stopPropagation();
        this.close();
        break;
      case 'Tab':
        this.close(false);
        break;
    }
  }

  /** Open below the trigger, or above when the space under it is short. */
  private place() {
    const rect = this.trigger()?.nativeElement.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom;
    const up = below < PANEL_MAX_HEIGHT && rect.top > below;
    this.panelStyle.set({
      left: `${Math.min(rect.left, window.innerWidth - MIN_PANEL_WIDTH - 8)}px`,
      width: `${Math.max(rect.width, MIN_PANEL_WIDTH)}px`,
      ...(up ? { bottom: `${window.innerHeight - rect.top + 6}px` } : { top: `${rect.bottom + 6}px` }),
      maxHeight: `${Math.min(PANEL_MAX_HEIGHT, (up ? rect.top : below) - 16)}px`,
    });
  }

  private scrollToActive() {
    setTimeout(() => this.panel()?.nativeElement.querySelector('.sel__option--active')?.scrollIntoView({ block: 'nearest' }));
  }

  @HostListener('document:mousedown', ['$event'])
  onOutside(event: MouseEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close(false);
  }

  ngOnDestroy() {
    window.removeEventListener('scroll', this.onViewportChange, true);
    window.removeEventListener('resize', this.onViewportChange);
  }

  /** The panel is fixed, so any scroll outside it (or a resize) would leave it floating: close. */
  private onViewportChange = (event: Event) => {
    if (event.type === 'scroll' && this.panel()?.nativeElement.contains(event.target as Node)) return;
    this.close(false);
  };
}
