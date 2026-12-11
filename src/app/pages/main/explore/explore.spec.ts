import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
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
});
