import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { PremiumService } from '../../../core/services/main/premium/premium.service';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { PostCard } from '../../../shared/reusables/post-card/post-card';
import { Deck } from './deck';
import { FeedCard } from './feed-card';
import { JobCard } from './job-card';
import { Swipe } from './swipe';

describe('Deck', () => {
  const job = (id: string, extra: object = {}) => ({
    id, title: `Job ${id}`, companyName: 'Acme', company: { username: 'acme', name: 'Acme', verified: true }, responsibilities: 'Design\n- Test',
    postingType: 'COMPANY', isSalaryVisible: true, salaryMin: 15_000_000, salaryMax: 25_000_000, ...extra,
  });
  const post = { id: 'p1', title: 'Hello', body: 'world', author: { name: 'Ana', username: 'ana' }, saved: false, hashtags: [], attachments: [], images: [] };

  function open(jobList: object[] = [job('j1'), job('j2')], apply = () => of({}), kind: 'posts' | 'jobs' = 'jobs', plan = 'FREE') {
    const jobs = {
      searchJobs: jasmine.createSpy().and.returnValue(of({ data: jobList })),
      aiSearch: jasmine.createSpy().and.returnValue(of({ data: { criteria: [{ kind: 'word', word: 'go' }], jobs: [{ job: job('ai'), met: [true] }] } })),
      skipJob: jasmine.createSpy().and.returnValue(of({})),
      saveJob: jasmine.createSpy().and.returnValue(of({})),
      unsaveJob: jasmine.createSpy().and.returnValue(of({})),
      blockTeam: jasmine.createSpy().and.returnValue(of({})),
      comments: jasmine.createSpy().and.returnValue(of({ data: [] })),
      comment: jasmine.createSpy().and.returnValue(of({ data: [{ id: 'c1', body: 'Hi', createdAt: new Date().toISOString(), author: { name: 'Me' }, canDelete: true }] })),
      applyJob: jasmine.createSpy().and.callFake(apply),
    };
    const posts = { feed: () => of([post]), react: jasmine.createSpy().and.returnValue(of({})), comments: () => of([]) };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: JobService, useValue: jobs }, { provide: PostService, useValue: posts }, { provide: AccountService, useValue: {} }, { provide: PremiumService, useValue: { overview: () => of({ current: { planCode: plan } }) } }],
    });
    TestBed.overrideComponent(FeedCard, { remove: { imports: [PostCard] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    const fixture = TestBed.createComponent(Deck);
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, page: fixture.componentInstance, jobs, posts };
  }

  it('deals one card at a time and remembers what was skipped', () => {
    const { fixture, el, page, jobs } = open();
    expect(jobs.searchJobs.calls.mostRecent().args[0].sort).toBe('relevance');
    expect(page.current()!.key).toBe('job-j1');
    expect(el.querySelector('app-job-card .title')!.textContent).toBe('Job j1');
    expect(el.querySelector('app-job-card .chips')!.textContent).toContain('IDR 15M - 25M');
    expect(Array.from(el.querySelectorAll('app-job-card li'), (li) => li.textContent!.trim())).toEqual(['Design', 'Test']);
    expect(el.querySelector('app-job-card [aria-label="Verified"]')).not.toBeNull();
    expect(el.querySelector('app-action-bar')!.classList).toContain('is-small');
    fixture.detectChanges();

    // saving keeps the card, and a second tap takes it back
    page.toggleSave();
    expect(page.isSaved()).toBeTrue();
    page.toggleSave();
    expect(jobs.unsaveJob).toHaveBeenCalledWith('j1');

    page.skip();
    expect(jobs.skipJob).toHaveBeenCalledWith('j1');
    expect(page.current()!.key).toBe('job-j2');
  });

  it('shows an ad after five cards, which can only be passed or opened', async () => {
    const { fixture, el, page, jobs } = open([...['1', '2', '3', '4', '5', '6'].map((n) => job(n)), job('ad', { promoted: true })]);
    for (let i = 0; i < 5; i++) {
      expect(page.current()!.job?.promoted).toBeFalsy();
      page.skip();
    }
    expect(page.current()!.key).toBe('job-ad');
    fixture.detectChanges();
    expect(el.querySelector('app-ad-card .badge')!.textContent).toContain('Sponsored');
    expect(el.querySelector('.home__layer')).toBeNull();
    page.comment();
    fixture.detectChanges();
    await fixture.whenStable(); // ngModel disables its control in a microtask
    // an ad's comments can only be read
    expect(el.querySelector<HTMLTextAreaElement>('app-discussion textarea')!.disabled).toBeTrue();
    expect(el.querySelector('app-discussion .close')).toBeNull();
    page.closeTalk();

    const skipped = jobs.skipJob.calls.count();
    page.swipedRight();
    expect(jobs.applyJob).not.toHaveBeenCalled();
    expect(jobs.skipJob.calls.count()).toBe(skipped);
    expect(page.current()!.job!.promoted).toBeFalsy();
  });

  it('opens the comments of a card beside it', async () => {
    const { fixture, el, page, jobs } = open();
    page.comment();
    fixture.detectChanges();
    expect(jobs.comments).toHaveBeenCalledWith('j1');
    expect(el.querySelector('.talk app-job-card.is-detail')).not.toBeNull();

    await fixture.whenStable(); // the form control registers in a microtask
    const box = el.querySelector('textarea')!;
    box.value = 'Hi';
    box.dispatchEvent(new Event('input'));
    el.querySelector('app-discussion form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(jobs.comment).toHaveBeenCalledWith('j1', 'Hi');
    expect(el.querySelector('app-discussion article')!.textContent).toContain('Hi');

    page.closeTalk();
    fixture.detectChanges();
    expect(el.querySelector('.talk')).toBeNull();
  });

  it('blocks the team behind a job and drops all of its cards', () => {
    const { fixture, el, page, jobs } = open();
    fixture.detectChanges();
    const card = fixture.debugElement.query((d) => d.componentInstance instanceof JobCard).componentInstance as JobCard;
    card.blocked.emit();
    expect(jobs.blockTeam).toHaveBeenCalledWith('j1');
    expect(page.current()).toBeNull();
  });

  it('applies when swiped right, and keeps the card when applying fails', async () => {
    const { fixture, page, jobs } = open([job('j1')], () => throwError(() => ({ error: { message: 'Add a CV first.' } })));
    fixture.detectChanges();
    const card = fixture.debugElement.query((d) => d.componentInstance instanceof Swipe).componentInstance as Swipe;
    const swipe = async (dx: number) => {
      const target = document.createElement('div');
      card.pointerDown({ button: 0, clientX: 0, clientY: 0, target, currentTarget: target, pointerId: 1 } as never);
      card.pointerMove({ clientX: dx, clientY: 0 } as never);
      card.pointerUp();
      await new Promise((done) => setTimeout(done, 300));
    };

    await swipe(40);
    expect(jobs.applyJob).not.toHaveBeenCalled();
    expect(card.dragX()).toBe(0);

    await swipe(150);
    expect(jobs.applyJob).toHaveBeenCalledWith('j1', { sourceCode: 'SWIPE', consentAiProcessing: false });
    expect(page.current()!.key).toBe('job-j1');
    expect(card.dragX()).toBe(0);
    expect(card.leaving()).toBeFalse();
  });

  it('searches the posts on Home, without ads', () => {
    const { page } = open([job('ad', { promoted: true })], () => of({}), 'posts');
    page.search('hello');
    expect(page.current()!.key).toBe('post-p1');
    page.search('job ad');
    expect(page.current()).toBeNull();
  });

  it('keeps jobs out of Home unless they are ads', () => {
    const { page, posts } = open([job('j1'), job('ad', { promoted: true })], () => of({}), 'posts');
    expect(page.current()!.key).toBe('post-p1');
    page.skip();
    expect(posts.react).toHaveBeenCalledWith('p1', 'SKIP', true);
    expect(page.current()!.key).toBe('job-ad');
  });

  it('asks AI Search for a paid plan, and the server for a free one', async () => {
    const typed = async (plan: string) => {
      TestBed.resetTestingModule();
      const opened = open([job('j1')], () => of({}), 'jobs', plan);
      opened.page.search('go');
      await new Promise((done) => setTimeout(done, 450));
      opened.fixture.detectChanges();
      return opened;
    };

    const free = await typed('FREE');
    expect(free.jobs.aiSearch).not.toHaveBeenCalled();
    expect(free.jobs.searchJobs.calls.mostRecent().args[0].q).toBe('go');

    const paid = await typed('PRO');
    expect(paid.jobs.aiSearch).toHaveBeenCalledWith('go');
    expect(paid.page.current()!.key).toBe('job-ai');
    expect(paid.el.querySelector('.home__marks')!.textContent).toContain('go');
  });
});
