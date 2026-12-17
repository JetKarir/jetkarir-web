import { Component, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matEditOutline, matSearchOutline, matTuneOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';

export type ItemState = 'Draft' | 'Active' | 'Closed';
export type StatusFilter = 'All' | ItemState;

const FILTERS: StatusFilter[] = ['All', 'Active', 'Draft', 'Closed'];

/** Head of the Posting and Hiring tabs: title, create button, search and a status filter. */
@Component({
  selector: 'app-list-toolbar',
  imports: [RouterLink, NgIcon, TPipe],
  providers: [provideIcons({ matEditOutline, matSearchOutline, matTuneOutline })],
  template: `
    <div class="lt__head">
      <h2>{{ heading() | t }}</h2>
      @if (createLink()) {
        <a class="lt__create" [routerLink]="createLink()" [attr.aria-label]="createLabel() | t" [title]="createLabel() | t"><ng-icon name="matEditOutline" size="17px" /></a>
      }
    </div>
    <div class="lt__row">
      <label class="lt__search">
        <ng-icon name="matSearchOutline" size="16px" />
        <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" [placeholder]="placeholder() | t" [attr.aria-label]="placeholder() | t" />
      </label>
      @if (filterable()) {
        <button type="button" class="lt__filter" [class.is-on]="status() !== 'All'" (click)="next()" [attr.aria-label]="'Filter status: {status}' | t: { status: (status() | t) }" [title]="'Filter status: {status}' | t: { status: (status() | t) }">
          <ng-icon name="matTuneOutline" size="19px" />
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .lt__head, .lt__row { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .lt__head h2 { margin: 0; font-size: 1rem; font-weight: 700; color: #021541; }
    .lt__row { margin-top: 1rem; }
    .lt__create { display: grid; place-items: center; width: 2.25rem; height: 2.25rem; border-radius: 50%; background: #fdc003; color: #6c5000; }
    .lt__search { display: flex; flex: 1; align-items: center; gap: 0.5rem; height: 2.5rem; padding: 0 0.75rem; border: 1px solid #dce1eb; border-radius: 12px; background: #f8f9ff; color: #596171; }
    .lt__search input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font: inherit; font-size: 0.8125rem; color: #021541; }
    .lt__search:focus-within { border-color: #9cadd1; }
    .lt__filter { display: grid; flex-shrink: 0; place-items: center; width: 2.5rem; height: 2.5rem; border: 0; border-radius: 12px; background: #e5eeff; color: #021541; cursor: pointer; }
    .lt__filter.is-on { background: #021541; color: #fff; }
  `,
})
export class ListToolbar {
  heading = input.required<string>();
  placeholder = input.required<string>();
  createLink = input<string | string[] | null>(null);
  createLabel = input('');
  filterable = input(true);
  query = model('');
  status = model<StatusFilter>('All');

  next() {
    this.status.set(FILTERS[(FILTERS.indexOf(this.status()) + 1) % FILTERS.length]);
  }
}
