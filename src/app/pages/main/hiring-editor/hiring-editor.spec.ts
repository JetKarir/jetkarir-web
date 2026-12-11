import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { HiringEditorPage } from './hiring-editor';

describe('HiringEditorPage', () => {
  let fixture: ComponentFixture<HiringEditorPage>;
  let page: HiringEditorPage;
  let http: HttpTestingController;
  let warnings: string[];

  const ok = (data: unknown) => ({ success: true, message: 'OK', data });
  const request = (path: string) => http.expectOne((r) => r.url.endsWith(path));
  const team = (username: string, myRole: string) => ({ id: username, username, name: username, myRole, myStatus: 'ACTIVE' });

  async function open(teams = [team('viewonly', 'MEMBER'), team('acme', 'RECRUITER')]) {
    request('api/v1/posts/ads/config').flush(ok({ available: true, pricePerDay: 20000, maxDays: 30 }));
    request('api/v1/me/teams').flush(ok({ teams }));
    request('master/employment-types').flush(ok([{ id: 1, code: 'FULL_TIME', name: 'Full-time' }, { id: 5, code: 'FREELANCE', name: 'Freelance' }]));
    request('master/work-modes').flush(ok([{ id: 1, code: 'ONSITE', name: 'On-site' }, { id: 2, code: 'HYBRID', name: 'Hybrid' }]));
    request('master/career-levels').flush(ok([]));
    request('master/categories').flush(ok([]));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function complete() {
    page.title = 'Product Designer';
    const box = fixture.nativeElement.querySelector('.pe__content') as HTMLElement;
    box.innerHTML = 'Design <b>great</b> things';
    box.dispatchEvent(new Event('input'));
    Object.assign(page, { city: 'Jakarta, Indonesia', salaryMin: 8000000, salaryMax: 15000000, hiringEnds: '2099-01-31' });
    for (const name of ['responsibilities', 'requirements', 'benefits'] as const) {
      page.adding[name] = name;
      page.addItem(name);
    }
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HiringEditorPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HiringEditorPage);
    page = fixture.componentInstance;
    warnings = [];
    spyOn(fixture.debugElement.injector.get(MessageService), 'add').and.callFake((m) => void warnings.push(m.detail ?? m.summary ?? ''));
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture.detectChanges();
  });

  it('collects each skill once and lets one be removed', async () => {
    await open();
    const page = fixture.componentInstance;
    page.addSkill('React');
    page.addSkill(' react ');
    page.addSkill('Go, SQL');
    expect(page.skillList()).toEqual(['React', 'Go  SQL']);
    page.removeSkill('React');
    expect(page.skills).toBe('Go  SQL');
  });

  it('hires as yourself by default and offers only the teams you may hire for', async () => {
    await open();
    expect(page.teams().map((t) => t.username)).toEqual(['acme']);
    expect(page.teamUsername()).toBe('');
    expect(page.workModeId).toBe('2');
    expect(page.employmentTypeId).toBe('1');
  });

  it('lets someone without a team post a job', async () => {
    await open([]);
    complete();
    const saved = page.publish();
    const req = request('api/v1/jobs');
    expect(req.request.body.teamUsername).toBeUndefined();
    req.flush(ok({ id: 'j1', status: 'PUBLISHED' }));
    await saved;
  });

  it('asks for every required field before publishing, then sends them', async () => {
    await open();
    page.pickTeam('acme');
    page.publish();
    expect(warnings.length).toBe(1);
    http.expectNone((r) => r.method === 'POST');

    complete();
    page.flows = ['CV Screening', ' ', 'User Interview'];
    const saved = page.publish();
    const req = request('api/v1/jobs');
    expect(req.request.body).toEqual(jasmine.objectContaining({
      teamUsername: 'acme', status: 'PUBLISHED', description: 'Design **great** things', salaryMin: 8000000,
      responsibilities: 'responsibilities', recruitmentFlow: ['CV Screening', 'User Interview'], audience: 'PUBLIC',
    }));
    expect(req.request.body.hiringEnds).toContain('2099-01-31');
    req.flush(ok({ id: 'j1', status: 'PUBLISHED' }));
    await saved;
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/jobs', 'j1']);
  });

  it('keeps a draft with only a title, and updates it the next time', async () => {
    await open();
    page.title = 'Later';
    let saved = page.save('DRAFT');
    request('api/v1/jobs').flush(ok({ id: 'j1', status: 'DRAFT' }));
    await saved;
    expect(page.id()).toBe('j1');
    saved = page.save('DRAFT');
    const req = request('api/v1/jobs/j1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.teamUsername).toBeUndefined();
    req.flush(ok({ id: 'j1', status: 'DRAFT' }));
    await saved;
  });

  it('reorders the recruitment flow', async () => {
    await open();
    page.flows = ['a', 'b', 'c'];
    page.moveFlow(2, 0);
    expect(page.flows).toEqual(['c', 'a', 'b']);
    page.moveFlow(0, -1);
    expect(page.flows).toEqual(['c', 'a', 'b']);
  });

  it('saves a draft, then sends the buyer to the payment page', async () => {
    await open();
    complete();
    page.promote.set(true);
    page.publish();
    expect(page.paying()).toBeTrue();
    page.agreed.set(true);
    const leave = spyOn(page, 'leave');
    const paying = page.pay();
    const create = request('api/v1/jobs');
    expect(create.request.body.status).toBe('DRAFT');
    create.flush(ok({ id: 'j1', status: 'DRAFT' }));
    await new Promise((r) => setTimeout(r));
    const buy = request('api/v1/jobs/j1/ads');
    expect(buy.request.body.days).toBe(7);
    buy.flush(ok({ id: 'a1', redirectUrl: 'https://pay.test' }));
    await paying;
    expect(leave).toHaveBeenCalledWith('https://pay.test');
  });
});
