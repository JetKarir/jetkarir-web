import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { PostEditorPage, localDateTime } from './post-editor';

describe('PostEditorPage', () => {
  let fixture: ComponentFixture<PostEditorPage>;
  let page: PostEditorPage;
  let http: HttpTestingController;
  let warnings: string[];

  const ok = (data: unknown) => ({ success: true, message: 'OK', data });
  const request = (path: string) => http.expectOne((r) => r.url.endsWith(path));
  const text = () => (fixture.nativeElement as HTMLElement).textContent!;

  async function open(adsAvailable = true) {
    request('api/v1/posts/ads/config').flush(ok({ available: adsAvailable, pricePerDay: 20000, maxDays: 30 }));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function type(body: string) {
    const box = fixture.nativeElement.querySelector('.pe__content') as HTMLElement;
    box.innerHTML = body;
    box.dispatchEvent(new Event('input'));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostEditorPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostEditorPage);
    page = fixture.componentInstance;
    const toast = fixture.debugElement.injector.get(MessageService);
    warnings = [];
    spyOn(toast, 'add').and.callFake((m) => void warnings.push(m.detail ?? m.summary ?? ''));
    fixture.detectChanges();
  });

  it('asks for a title and description before saving', async () => {
    await open();
    await page.publish();
    expect(warnings.length).toBe(1);
    http.expectNone((r) => r.method === 'POST');
  });

  it('sends the formatted description, audio, banner and hashtags', async () => {
    await open();
    page.title = 'T';
    type('<b>Hi</b>');
    page.music = 'Focused Flow';
    page.toggleBanner(true);
    page.banner.set({ key: 'post/me/b.png', url: 'u' });
    page.addHashtag(undefined, '#Go Lang!');
    page.buttonLabel = 'hidden';
    const saving = page.save('DRAFT');
    const req = request('api/v1/posts');
    expect(req.request.body).toEqual(jasmine.objectContaining({
      body: '**Hi**', music: 'Focused Flow', banner: 'post/me/b.png', hashtags: ['GoLang'], status: 'DRAFT', audience: 'PUBLIC',
      // the button box is closed, so what was typed in it is not sent
      buttonLabel: '',
    }));
    req.flush(ok({ id: 'p1' }));
    await saving;
  });

  it('refuses a banner toggle without a banner, and an end date in the past', async () => {
    await open();
    page.title = 'T';
    type('B');
    page.toggleBanner(true);
    await page.publish();
    page.toggleBanner(false);
    page.expires.set(true);
    page.endDate = localDateTime(new Date(Date.now() - 60_000));
    await page.publish();
    expect(warnings.length).toBe(2);
    http.expectNone((r) => r.method === 'POST');
  });

  it('suggests hashtags and offers to create the typed one', async () => {
    jasmine.clock().install();
    jasmine.clock().mockDate();
    try {
      await open();
      page.hashtagInput = 'des';
      page.onHashtagInput();
      jasmine.clock().tick(250);
      request('api/v1/posts/hashtags').flush(ok(['Design', 'DesignSystem']));
      page.hashtags.set(['design']);
      expect(page.freeSuggestions()).toEqual(['DesignSystem']);
      expect(page.typedTag()).toBe('des');
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('posts as a team picked in the list', async () => {
    request('api/v1/me/teams').flush(ok({ teams: [
      { id: '1', username: 'nex', name: 'Nex', myRole: 'ADMIN', myStatus: 'ACTIVE', avatarUrl: null },
      { id: '2', username: 'low', name: 'Low', myRole: 'MEMBER', myStatus: 'ACTIVE', avatarUrl: null },
    ] }));
    await open();
    expect(page.teams().map((t) => t.username)).toEqual(['nex']);
    page.pickAuthor('nex');
    fixture.detectChanges();
    expect(text()).toContain('@nex');
  });

  it('lists followers for Close Friends and turns ads off', async () => {
    await open();
    page.promote.set(true);
    page.setAudience('CLOSE_FRIENDS');
    request('api/v1/posts/close-friends').flush(ok([{ userId: 'u2', username: 'budi', name: 'Budi', close: false }]));
    fixture.detectChanges();
    expect(page.promote()).toBeFalse();
    expect(text()).toContain('Budi');

    page.toggleFriend(page.friends()![0]);
    request('close-friends/u2').flush({ message: 'no' }, { status: 400, statusText: 'Bad' });
    // a refused change is undone
    expect(page.friends()![0].close).toBeFalse();
  });

  it('saves a draft, then sends the buyer to the payment page', async () => {
    await open();
    page.title = 'T';
    type('B');
    page.promote.set(true);
    page.ad.days += 2;
    page.publish();
    fixture.detectChanges();
    expect(page.paying()).toBeTrue();
    expect(text()).toContain('Rp100.000');

    const leave = spyOn(page, 'leave');
    await page.pay();
    http.expectNone((r) => r.method === 'POST'); // the terms are not accepted yet
    page.agreed.set(true);
    const paying = page.pay();
    const save = request('api/v1/posts');
    expect(save.request.body.status).toBe('DRAFT');
    save.flush(ok({ id: 'p1' }));
    await Promise.resolve();
    const buy = request('posts/p1/ads');
    expect(buy.request.body).toEqual(jasmine.objectContaining({ days: 5, method: 'QRIS' }));
    buy.flush(ok({ id: 'a1', redirectUrl: 'https://pay.test' }));
    await paying;
    expect(leave).toHaveBeenCalledWith('https://pay.test');
  });

  it('cannot pay while payment is not set up', async () => {
    await open(false);
    page.title = 'T';
    type('B');
    page.promote.set(true);
    page.publish();
    page.agreed.set(true);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.pe__pay') as HTMLButtonElement).disabled).toBeTrue();
    await page.pay();
    http.expectNone((r) => r.method === 'POST');
  });
});
