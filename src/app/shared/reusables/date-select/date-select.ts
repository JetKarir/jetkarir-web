import { Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Select } from '../select/select';
import { dayOptions, monthOptions, yearOptions } from '../../utils/profile-format';

/**
 * Day / month / year dropdowns for a date, bound to a 'YYYY-MM-DD' string ('' while incomplete).
 * Replaces the browser's own date picker so it looks like the other fields.
 */
@Component({
  selector: 'app-date-select',
  imports: [Select],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DateSelect), multi: true }],
  templateUrl: './date-select.html',
  styleUrl: './date-select.scss',
})
export class DateSelect implements ControlValueAccessor {
  inputId = input<string | null>(null);
  minYear = input(1940);
  maxYear = input(new Date().getFullYear());

  day = signal('');
  month = signal('');
  year = signal('');
  disabled = signal(false);

  months = monthOptions();
  years = computed(() => yearOptions(this.minYear(), this.maxYear()));
  /** Only the days that exist in the chosen month and year. */
  days = computed(() => {
    const m = Number(this.month());
    const y = Number(this.year()) || 2000; // a leap year while no year is chosen
    return dayOptions(m ? new Date(y, m, 0).getDate() : 31);
  });

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null) {
    const [y = '', m = '', d = ''] = (value ?? '').split('-');
    this.year.set(y);
    this.month.set(m);
    this.day.set(d);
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

  set(part: 'day' | 'month' | 'year', value: string) {
    this[part].set(value);
    // 31 Jan -> Feb: pull the day back to the last day of the new month
    const max = this.days().length;
    if (Number(this.day()) > max) this.day.set(String(max).padStart(2, '0'));
    this.onTouched();
    this.onChange(this.day() && this.month() && this.year() ? `${this.year()}-${this.month()}-${this.day()}` : '');
  }
}
