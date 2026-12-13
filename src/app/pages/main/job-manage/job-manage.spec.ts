import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { JobService } from '../../../core/services/main/job/job.service';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { Applicant } from '../../../core/models/interface/job.interface';
import { JobManagePage, bucket } from './job-manage';

describe('JobManagePage', () => {
  const ok = <T>(data: T) => of({ success: true, data });
  const person = (id: string, over: object = {}) => ({ id, userId: id, fullName: id, status: 'APPLIED', appliedAt: '', ...over });

  function create(applicants: object[], api: object = {}, query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ChatService, useValue: {} },
        {
          provide: JobService,
          useValue: {
            getJobDetail: () => ok({ id: 'j1', title: 'Designer', status: 'PUBLISHED', recruitmentFlow: ['HR Interview', 'Test'] }),
            jobStats: () => ok({ views: 9, applied: 1, shortlisted: 0, days: [{ date: '2026-12-10', views: 9, applications: 1 }] }),
            jobApplicantPage: (_id: string, wanted: string, page: number, limit: number, find = '') => {
              const all = applicants as Applicant[];
              const tab = find ? bucket(all.find((a) => a.id === find) ?? all[0]) : wanted;
              const counts: Record<string, number> = {};
              all.forEach((a) => (counts[bucket(a)] = (counts[bucket(a)] ?? 0) + 1));
              const items = all.filter((a) => bucket(a) === tab).slice((page - 1) * limit, page * limit);
              return ok({ bucket: tab, items, counts });
            },
            ...api,
          },
        },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'j1' })), snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    TestBed.overrideComponent(JobManagePage, { remove: { imports: [MainWidget] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    const fixture = TestBed.createComponent(JobManagePage);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the numbers and a tab for each step of the flow', () => {
    const { fixture, page, el } = create([person('budi')]);
    expect(el.querySelector('.pm__numbers')!.textContent).toContain('9');
    expect(page.tabs().map((t) => t.key)).toEqual(['dashboard', 'applied', 'step:HR Interview', 'step:Test', 'offered', 'accepted', 'rejected']);
    page.select('applied');
    fixture.detectChanges();
    expect(el.querySelector('.jm-card')!.textContent).toContain('budi');
  });

  it('lists each applicant under one tab', () => {
    expect(bucket(person('a') as never)).toBe('applied');
    expect(bucket(person('b', { status: 'INTERVIEW', stage: 'HR Interview' }) as never)).toBe('step:HR Interview');
    expect(bucket(person('c', { status: 'OFFERED', stage: 'Test' }) as never)).toBe('offered');
    expect(bucket(person('d', { status: 'OFFERED', offerDecision: 'ACCEPTED' }) as never)).toBe('accepted');
    expect(bucket(person('e', { status: 'REJECTED', stage: 'Test' }) as never)).toBe('rejected');
  });

  it('moves an applicant to the next step from the Action dialog', () => {
    const calls: unknown[][] = [];
    const { fixture, page, el } = create([person('budi')], {
      advanceApplicant: (...args: unknown[]) => {
        calls.push(args);
        return ok(person('budi', { status: 'INTERVIEW', stage: 'HR Interview' }));
      },
    });
    page.select('applied');
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.jm-action')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('button.jm-next')!.click();
    fixture.detectChanges();
    expect(calls).toEqual([['j1', 'budi', '']]);
    expect(page.count('step:HR Interview')).toBe(1);
    expect(page.count('applied')).toBe(0);
  });

  it('opens the tab of the applicant named in the address', () => {
    const { page } = create([person('budi', { status: 'ASSESSMENT', stage: 'Test' })], {}, { applicant: 'budi' });
    expect(page.tab()).toBe('step:Test');
    // after the last step comes the offer
    expect(page.next(page.applicants()[0])).toBe('');
  });

  it('loads a tab a page at a time while the tab counts stay whole', () => {
    const many = Array.from({ length: 30 }, (_, i) => person('p' + i));
    const { fixture, page } = create(many);
    page.select('applied');
    fixture.detectChanges();
    expect(page.count('applied')).toBe(30);
    expect(page.applicants().length).toBe(25);
    expect(page.hasMore()).toBeTrue();
    page.loadMore();
    expect(page.applicants().length).toBe(30);
    expect(page.hasMore()).toBeFalse();
  });

  it('starts over from the first page of a tab it moves to', () => {
    const { page } = create([person('a'), person('b', { status: 'REJECTED' })]);
    page.select('rejected');
    expect(page.applicants().map((a) => a.id)).toEqual(['b']);
    expect(page.count('applied')).toBe(1);
  });
});
