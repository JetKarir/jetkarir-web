import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { ExplorePage, mix } from './explore';

describe('ExplorePage', () => {
  const job = { id: 'j1', title: 'Designer', companyName: 'Acme', city: 'Kota Bandung' };
  const post = { id: 'p1', title: 'My portfolio', body: '**bold**', images: [], author: { name: 'Ana' } };

  it('takes jobs and posts in turns', () => {
    expect(mix([job, { ...job, id: 'j2' }] as never, [post] as never).map((c) => c.key)).toEqual(['job-j1', 'post-p1', 'job-j2']);
  });

  it('loads what each tab needs', async () => {
    const searchJobs = jasmine.createSpy().and.returnValue(of({ data: [job] }));
    const explore = jasmine.createSpy().and.returnValue(of([post]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: JobService, useValue: { searchJobs, regions: () => of({ data: [] }) } },
        { provide: PostService, useValue: { explore } },
        { provide: ProfileService, useValue: { people: () => of([{ userId: 'u1', name: 'Budi', username: 'budi' }]) } },
        { provide: TeamService, useValue: { search: () => of([{ id: 't1', name: 'Tim', username: 'tim' }]) } },
      ],
    });
    TestBed.overrideComponent(ExplorePage, { remove: { imports: [MainWidget] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    const fixture: ComponentFixture<ExplorePage> = TestBed.createComponent(ExplorePage);
    const el: HTMLElement = fixture.nativeElement;
    const settle = async () => {
      fixture.detectChanges();
      await new Promise((done) => setTimeout(done, 400));
      fixture.detectChanges();
    };
    const open = async (label: string) => {
      Array.from(el.querySelectorAll<HTMLButtonElement>('[role=tab]')).find((b) => b.textContent!.trim() === label)!.click();
      await settle();
    };

    await settle();
    expect(el.querySelectorAll('.ex__card').length).toBe(1);
    expect(explore).not.toHaveBeenCalled();

    await open('For You');
    expect(el.querySelectorAll('.ex__card').length).toBe(2);
    expect(searchJobs.calls.mostRecent().args[0].sort).toBe('relevance');
    await open('Following');
    expect(explore.calls.mostRecent().args).toEqual(['', true]);
    expect(searchJobs.calls.mostRecent().args[0].following).toBeTrue();
    await open('People');
    expect(el.querySelector('.ex__entity')!.getAttribute('href')).toBe('/?person=budi');
    await open('Companies');
    expect(el.querySelector('.ex__entity')!.getAttribute('href')).toBe('/?company=tim');
  });

  describe('more jobs', () => {
    const job = { id: 'j1', title: 'Designer', companyName: 'Acme', city: 'Kota Bandung' };
    const meta = (page: number) => ({ page, limit: 24, total: 2, totalPages: 2 });

    // a browser that lays the page out shows the end of a short list at once; the test decides when
    const RealObserver = window.IntersectionObserver;
    let reachEnd: () => void;
    beforeEach(() => {
      (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          reachEnd = () => callback([{ isIntersecting: true }]);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    });
    afterEach(() => ((window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = RealObserver));

    function open(searchJobs: jasmine.Spy) {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          { provide: JobService, useValue: { searchJobs, regions: () => of({ data: [] }) } },
          { provide: PostService, useValue: { explore: () => of([]) } },
          { provide: ProfileService, useValue: { people: () => of([]) } },
          { provide: TeamService, useValue: { search: () => of([]) } },
        ],
      });
      TestBed.overrideComponent(ExplorePage, { remove: { imports: [MainWidget] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
      const fixture: ComponentFixture<ExplorePage> = TestBed.createComponent(ExplorePage);
      const settle = async () => {
        fixture.detectChanges();
        await new Promise((done) => setTimeout(done, 400));
        fixture.detectChanges();
      };
      return { el: fixture.nativeElement as HTMLElement, settle };
    }

    it('adds the next page under the cards, once, and stops at the last page', async () => {
      const searchJobs = jasmine.createSpy().and.callFake((p: { page: number }) =>
        of(p.page === 1 ? { data: [job], meta: meta(1) } : { data: [job, { ...job, id: 'j2' }], meta: meta(2) }),
      );
      const { el, settle } = open(searchJobs);
      await settle();
      expect(el.querySelectorAll('.ex__card').length).toBe(1);
      expect(searchJobs.calls.mostRecent().args[0].page).toBe(1);

      el.querySelector<HTMLButtonElement>('.ex__more-btn')!.click();
      await settle();
      expect(searchJobs.calls.mostRecent().args[0].page).toBe(2);
      // j1 came again on page 2 and is not shown twice
      expect(el.querySelectorAll('.ex__card').length).toBe(2);
      expect(el.querySelector('.ex__more-btn')).toBeNull();
    });

    it('loads the next page by itself when the end of the list comes into view', async () => {
      const searchJobs = jasmine.createSpy().and.callFake((p: { page: number }) =>
        of(p.page === 1 ? { data: [job], meta: meta(1) } : { data: [{ ...job, id: 'j2' }], meta: meta(2) }),
      );
      const { el, settle } = open(searchJobs);
      await settle();
      expect(searchJobs).toHaveBeenCalledTimes(1);
      reachEnd();
      await settle();
      expect(searchJobs).toHaveBeenCalledTimes(2);
      expect(el.querySelectorAll('.ex__card').length).toBe(2);
      // the last page is in: reaching the end again asks for nothing
      reachEnd();
      await settle();
      expect(searchJobs).toHaveBeenCalledTimes(2);
    });

    it('offers a retry when the next page fails', async () => {
      let failed = false;
      const searchJobs = jasmine.createSpy().and.callFake((p: { page: number }) => {
        if (p.page === 1) return of({ data: [job], meta: meta(1) });
        if (!failed) {
          failed = true;
          return throwError(() => new Error('down'));
        }
        return of({ data: [{ ...job, id: 'j2' }], meta: meta(2) });
      });
      const { el, settle } = open(searchJobs);
      await settle();
      el.querySelector<HTMLButtonElement>('.ex__more-btn')!.click();
      await settle();
      // the cards stay, and so does the way to ask again
      expect(el.querySelectorAll('.ex__card').length).toBe(1);
      el.querySelector<HTMLButtonElement>('.ex__more .ex__state button')!.click();
      await settle();
      expect(el.querySelectorAll('.ex__card').length).toBe(2);
    });
  });
});
