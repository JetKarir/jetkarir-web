import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { JobService } from '../../../core/services/main/job/job.service';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { JobManagePage } from './job-manage';

describe('JobManagePage', () => {
  it('shows the numbers and who applied', () => {
    const ok = <T>(data: T) => of({ success: true, data });
    const api = {
      getJobDetail: () => ok({ id: 'j1', title: 'Designer', status: 'PUBLISHED' }),
      jobStats: () => ok({ views: 9, applied: 1, shortlisted: 0, days: [{ date: '2026-12-10', views: 9, applications: 1 }] }),
      jobApplicants: () => ok([{ id: 'a1', fullName: 'Budi Santoso', status: 'PROCESSING', appliedAt: '' }]),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: JobService, useValue: api },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'j1' })), snapshot: {} } },
      ],
    });
    TestBed.overrideComponent(JobManagePage, { remove: { imports: [MainWidget] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    const fixture = TestBed.createComponent(JobManagePage);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.pm__numbers')!.textContent).toContain('9');
    fixture.componentInstance.tab.set('applied');
    fixture.detectChanges();
    expect(el.querySelector('.pm__person')!.textContent).toContain('Budi Santoso');
  });
});
