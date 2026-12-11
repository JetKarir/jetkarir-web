import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Post } from '../../../core/models/interface/post.interface';
import { postState } from '../../../shared/reusables/post-status-card/post-status-card';
import { PostManagePage } from './post-manage';

const post = {
  id: 'p1', title: 'My post', body: '**x**', hashtags: [], images: [], attachments: [], music: '', status: 'DRAFT',
  author: { userId: 'u', username: 'ana', name: 'Ana' }, createdAt: '2026-01-01T00:00:00Z',
} as unknown as Post;

describe('PostManagePage', () => {
  let fixture: ComponentFixture<PostManagePage>;
  let http: HttpTestingController;
  const ok = (data: unknown) => ({ success: true, message: 'OK', data });
  const request = (path: string) => http.expectOne((r) => r.url.endsWith(path));
  const text = () => (fixture.nativeElement as HTMLElement).textContent!;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostManagePage],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'p1' })), snapshot: {} } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostManagePage);
    fixture.detectChanges();
  });

  it('shows the numbers, checks a pending payment and filters who liked', () => {
    request('posts/p1').flush(ok(post));
    request('posts/p1/stats').flush(ok({
      impressions: 7, likes: 1, comments: 2,
      days: [{ date: '2026-12-09', views: 1, likes: 0, comments: 0 }, { date: '2026-12-10', views: 4, likes: 0, comments: 0 }],
      people: [{ userId: 'b', username: 'budi', name: 'Budi', headline: 'Go developer', likedAt: '' }],
      ad: { id: 'a1', postId: 'p1', days: 3, amount: 60000, status: 'PENDING', redirectUrl: 'https://pay.test' },
    }));
    // coming back from the payment page the state is asked for at once
    request('ads/a1/sync').flush(ok({ id: 'a1', days: 3, amount: 60000, status: 'ACTIVE', endsAt: '2026-12-13T00:00:00Z' }));
    request('posts/p1').flush(ok({ ...post, status: 'PUBLISHED' }));
    fixture.detectChanges();

    const page = fixture.componentInstance;
    expect(text()).toContain('Rp60.000');
    expect(page.state()).toBe('Active');
    expect(page.chart().map((d) => d.height)).toEqual([25, 100]);

    page.tab.set('likes');
    fixture.detectChanges();
    expect(text()).toContain('Go developer');
    page.query.set('designer');
    expect(page.people()).toEqual([]);
  });

  it('says so when the post is not mine', () => {
    request('posts/p1').flush(ok(post));
    request('posts/p1/stats').flush({}, { status: 404, statusText: 'Not found' });
    fixture.detectChanges();
    expect(fixture.componentInstance.failed()).toBeTrue();
  });

  it('names the state of a post', () => {
    expect(postState({ status: 'DRAFT' })).toBe('Draft');
    expect(postState({ status: 'PUBLISHED' })).toBe('Active');
    expect(postState({ status: 'PUBLISHED', expiresAt: '2000-01-01T00:00:00Z' })).toBe('Closed');
  });
});
