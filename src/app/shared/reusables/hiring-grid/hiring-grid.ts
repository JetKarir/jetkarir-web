import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline, matLocationOnOutline, matScheduleOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { ItemState, ListToolbar, StatusFilter } from '../list-toolbar/list-toolbar';

/** Draft, Active, or Closed once it is closed or its hiring end passed. */
export function jobState(job: Pick<JobListItem, 'status' | 'hiringEnds'>): ItemState {
  if (job.status === 'DRAFT') return 'Draft';
  const ended = job.hiringEnds && new Date(job.hiringEnds).getTime() < Date.now();
  return job.status === 'CLOSED' || ended ? 'Closed' : 'Active';
}

/** "Active Hiring": the job cards of a profile or team. Those who run them open the manage page. */
@Component({
  selector: 'app-hiring-grid',
  imports: [RouterLink, NgIcon, TPipe, ListToolbar],
  providers: [provideIcons({ matApartmentOutline, matLocationOnOutline, matScheduleOutline })],
  template: `
    <app-list-toolbar
      heading="Active Hiring"
      placeholder="Search active hiring..."
      [createLink]="createLink()"
      createLabel="Create Hiring"
      [filterable]="manage()"
      [(query)]="query"
      [(status)]="status"
    />
    <div class="hg">
      @for (job of shown(); track job.id) {
        @let state = stateOf(job);
        <a class="card" [routerLink]="manage() ? ['/jobs', job.id, 'manage'] : ['/jobs', job.id]">
          <span class="card__cover">
            @if (job.bannerUrl) {
              <img [src]="job.bannerUrl" alt="" loading="lazy" />
            }
            <span class="card__icon">
              @if (job.company?.logoUrl) {
                <img [src]="job.company!.logoUrl" alt="" />
              } @else {
                <ng-icon name="matApartmentOutline" size="16px" />
              }
            </span>
          </span>
          <span class="card__body">
            <strong class="card__title">{{ job.title }}</strong>
            <span class="card__who">{{ job.companyName }}</span>
            @if (job.city) {
              <span class="card__line"><ng-icon name="matLocationOnOutline" size="11px" />{{ job.city }}</span>
            }
            <span class="card__line"><ng-icon name="matScheduleOutline" size="11px" />{{ job.employmentType }}</span>
            @if (manage()) {
              <span class="card__state" [attr.data-state]="state">{{ state | t }}</span>
            }
          </span>
        </a>
      }
    </div>
    @if (!shown().length) {
      <p class="hg__empty">{{ (jobs().length ? 'No match.' : 'No job listings yet.') | t }}</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
    .hg { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: 0.5rem; }
    .hg__empty { margin: 0; padding: 1.5rem 0; text-align: center; font-size: 0.75rem; color: #697086; }
    .card { display: flex; flex-direction: column; min-width: 0; overflow: hidden; border: 1px solid #d8dde8; border-radius: 8px; background: #fff; text-decoration: none; }
    .card:hover { box-shadow: 0 4px 12px rgba(2, 21, 65, 0.12); }
    .card__cover { position: relative; height: 3rem; background: #021541; }
    .card__cover > img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0.55; }
    .card__icon { position: absolute; bottom: -1rem; left: 0.75rem; display: grid; place-items: center; width: 2rem; height: 2rem; overflow: hidden; border: 2px solid #fff; border-radius: 50%; background: #fff; color: #021541; }
    .card__icon img { width: 100%; height: 100%; object-fit: cover; }
    .card__body { display: flex; flex: 1; flex-direction: column; gap: 0.125rem; min-width: 0; padding: 1.25rem 0.75rem 0.75rem; }
    .card__title { display: -webkit-box; overflow: hidden; min-height: 2rem; font-size: 0.6875rem; line-height: 1rem; color: #021541; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
    .card__who { overflow: hidden; font-size: 0.625rem; font-weight: 600; color: #596171; text-overflow: ellipsis; white-space: nowrap; }
    .card__line { display: flex; align-items: center; gap: 0.25rem; font-size: 0.5625rem; color: #596171; }
    .card__state { align-self: flex-start; margin-top: 0.5rem; padding: 0.125rem 0.5rem; border-radius: 999px; font-size: 0.5625rem; font-weight: 600; background: #f2f4f8; color: #596171; }
    .card__state[data-state='Active'] { background: #fff7dc; color: #6c5000; }
    .card__state[data-state='Draft'] { background: #eff4ff; color: #345bba; }
  `,
})
export class HiringGrid {
  jobs = input.required<JobListItem[]>();
  manage = input(false);
  createLink = input<string | string[] | null>(null);

  query = signal('');
  status = signal<StatusFilter>('All');
  readonly stateOf = jobState;

  shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.jobs().filter(
      (job) =>
        (this.status() === 'All' || jobState(job) === this.status()) &&
        `${job.title} ${job.companyName} ${job.city ?? ''}`.toLowerCase().includes(q),
    );
  });
}
