import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { ExploreProfile } from './explore-profile';

describe('ExploreProfile', () => {
  it('shows a company and follows it', () => {
    const company = {
      username: 'tim', name: 'Tim', memberCount: 3, hiringCount: 2, followerCount: 0, isFollowing: false,
      foundedYear: 2015, companySize: '11–50', culture: ['Inovasi'], tags: [], myStatus: null, joinPolicy: 'OPEN',
    };
    const asked: unknown[][] = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ProfileService, useValue: {} },
        { provide: PostService, useValue: {} },
        { provide: ChatService, useValue: {} },
        {
          provide: TeamService,
          useValue: {
            get: () => of(company),
            follow: (...args: unknown[]) => {
              asked.push(args);
              return of({ ...company, isFollowing: true, followerCount: 1 });
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ExploreProfile);
    fixture.componentRef.setInput('kind', 'company');
    fixture.componentRef.setInput('username', 'tim');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('2015');
    expect(el.textContent).toContain('Inovasi');
    el.querySelector<HTMLButtonElement>('.xp__follow')!.click();
    fixture.detectChanges();
    expect(asked).toEqual([['tim', true]]);
    expect(el.querySelector('.xp__stats strong')!.textContent).toBe('1');
  });
});
