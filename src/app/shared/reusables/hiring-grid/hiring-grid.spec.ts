import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { HiringGrid, jobState } from './hiring-grid';

const job = (id: string, title: string, more: Partial<JobListItem> = {}) =>
  ({ id, title, companyName: 'Acme', city: 'Jakarta', employmentType: 'FULL_TIME', status: 'PUBLISHED', ...more }) as JobListItem;

describe('HiringGrid', () => {
  const jobs = [
    job('1', 'Designer'),
    job('2', 'Engineer', { status: 'DRAFT' }),
    job('3', 'Writer', { hiringEnds: '2020-01-01T00:00:00Z' }),
  ];

  function setup(manage: boolean) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HiringGrid);
    fixture.componentRef.setInput('jobs', jobs);
    fixture.componentRef.setInput('manage', manage);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const links = () => Array.from(el.querySelectorAll('a.card'), (a) => a.getAttribute('href'));
    return { fixture, el, links };
  }

  it('reads draft, active and closed from the job', () => {
    expect(jobs.map(jobState)).toEqual(['Active', 'Draft', 'Closed']);
  });

  it('searches, filters by status and opens the manage page for those who run it', () => {
    const { fixture, el, links } = setup(true);
    expect(links()).toEqual(['/jobs/1/manage', '/jobs/2/manage', '/jobs/3/manage']);
    const filter = el.querySelector<HTMLButtonElement>('.lt__filter')!;
    filter.click();
    filter.click();
    fixture.detectChanges();
    expect(links()).toEqual(['/jobs/2/manage']);
    fixture.componentInstance.status.set('All');
    fixture.componentInstance.query.set('writ');
    fixture.detectChanges();
    expect(links()).toEqual(['/jobs/3/manage']);
  });

  it('gives visitors plain job links without status or filter', () => {
    const { el, links } = setup(false);
    expect(links()[0]).toBe('/jobs/1');
    expect(el.querySelector('.lt__filter')).toBeNull();
    expect(el.querySelector('.card__state')).toBeNull();
  });
});
