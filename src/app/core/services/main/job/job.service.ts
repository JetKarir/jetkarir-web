import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import {
  JobListItem,
  JobComment, JobDetail,
  CandidateFilter, MatchExplanation, JobInsight, JobStats, TeamDashboard,
  Region,
  JobSearchParams,
  JobCreateRequest,
  Applicant,
  ApplicantPage,
  ApplicantStatus,
  MasterItem,
  SavedJob,
} from '../../../models/interface/job.interface';
import { Ad, AdInput } from '../../../models/interface/post.interface';
import { ApplicationFeedback, Application, ApplyRequest, AutoApply } from '../../../models/interface/application.interface';

const BASE = `${environment.API_URL}api/v1`;

function fileBody(file: File) {
  const body = new FormData();
  body.set('file', file, file.name);
  return body;
}

@Injectable({ providedIn: 'root' })
export class JobService {
  private http = inject(HttpClient);

  searchJobs(params: JobSearchParams = {}) {
    let httpParams = new HttpParams();
    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.following) httpParams = httpParams.set('following', true);
    if (params.categoryId) httpParams = httpParams.set('categoryId', params.categoryId);
    if (params.city) httpParams = httpParams.set('city', params.city);
    if (params.province) httpParams = httpParams.set('province', params.province);
    if (params.salaryMin) httpParams = httpParams.set('salaryMin', params.salaryMin);
    if (params.salaryMax) httpParams = httpParams.set('salaryMax', params.salaryMax);
    if (params.sort) httpParams = httpParams.set('sort', params.sort);
    if (params.hideActed) httpParams = httpParams.set('hideActed', true);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.limit) httpParams = httpParams.set('limit', params.limit);
    if (params.fieldIds?.length) {
      params.fieldIds.forEach((id) => (httpParams = httpParams.append('fieldIds', id)));
    }
    if (params.workModeIds?.length) {
      params.workModeIds.forEach((id) => (httpParams = httpParams.append('workModeIds', id)));
    }
    if (params.employmentTypeIds?.length) {
      params.employmentTypeIds.forEach(
        (id) => (httpParams = httpParams.append('employmentTypeIds', id)),
      );
    }
    if (params.careerLevelIds?.length) {
      params.careerLevelIds.forEach((id) => (httpParams = httpParams.append('careerLevelIds', id)));
    }

    return this.http
      .get<ApiResponse<JobListItem[]>>(`${BASE}/jobs`, { params: httpParams })
      .pipe(catchError((err) => throwError(() => err)));
  }

  getJobDetail(jobId: string) {
    return this.http
      .get<ApiResponse<JobDetail>>(`${BASE}/jobs/${jobId}`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  applyJob(jobId: string, body: ApplyRequest) {
    return this.http
      .post<ApiResponse<Application>>(`${BASE}/jobs/${jobId}/applications`, body)
      .pipe(catchError((err) => throwError(() => err)));
  }

  createJob(body: JobCreateRequest) {
    return this.http
      .post<ApiResponse<JobDetail>>(`${BASE}/jobs`, body)
      .pipe(catchError((err) => throwError(() => err)));
  }

  teamJobs(username: string) {
    return this.http
      .get<ApiResponse<JobListItem[]>>(`${BASE}/teams/${username}/jobs`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  /** The jobs a person posted in their own name. */
  profileJobs(username: string) {
    return this.http.get<ApiResponse<JobListItem[]>>(`${BASE}/profiles/${username}/jobs`);
  }

  /** Provinces and cities of Indonesia; without a query the provinces. */
  regions(q: string) {
    return this.http.get<ApiResponse<Region[]>>(`${BASE}/regions`, { params: q ? { q } : {} });
  }

  /** All of a team's hiring; admins and recruiters only. */
  teamDashboard(username: string) {
    return this.http.get<ApiResponse<TeamDashboard>>(`${BASE}/teams/${username}/dashboard`);
  }

  /** lang is the language the AI writes in: the one the reader is using now. */
  insight(jobId: string, lang: string) {
    return this.http.get<ApiResponse<JobInsight>>(`${BASE}/jobs/${jobId}/insight`, { params: { lang } });
  }

  explainMatch(jobId: string, applicationId: string, lang: string) {
    return this.http.get<ApiResponse<MatchExplanation>>(`${BASE}/jobs/${jobId}/applications/${applicationId}/match`, { params: { lang } });
  }

  filterTeamPeople(username: string, scope: 'applicants' | 'members', q: string) {
    return this.http.get<ApiResponse<CandidateFilter>>(`${BASE}/teams/${username}/candidate-filter`, { params: { scope, q } });
  }

  filterApplicants(jobId: string, q: string) {
    return this.http.get<ApiResponse<CandidateFilter>>(`${BASE}/jobs/${jobId}/candidate-filter`, { params: { q } });
  }

  jobStats(jobId: string) {
    return this.http.get<ApiResponse<JobStats>>(`${BASE}/jobs/${jobId}/stats`);
  }

  /** Keeps a job out of my home feed. */
  skipJob(jobId: string) {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/skip`, {});
  }

  reportJob(jobId: string, reason: string) {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/report`, { reason });
  }

  shareJob(jobId: string) {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/share`, {});
  }

  /** Hides everything from the team behind a job. */
  blockTeam(jobId: string) {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/block`, {});
  }

  comments(jobId: string) {
    return this.http.get<ApiResponse<JobComment[]>>(`${BASE}/jobs/${jobId}/comments`);
  }

  comment(jobId: string, body: string) {
    return this.http.post<ApiResponse<JobComment[]>>(`${BASE}/jobs/${jobId}/comments`, { body });
  }

  deleteComment(jobId: string, commentId: string) {
    return this.http.delete<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/comments/${commentId}`);
  }

  saveJob(jobId: string) {
    return this.http
      .put<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/save`, {})
      .pipe(catchError((err) => throwError(() => err)));
  }

  unsaveJob(jobId: string) {
    return this.http
      .delete<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}/save`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  savedJobs(page = 1, limit = 100) {
    return this.http
      .get<ApiResponse<SavedJob[]>>(`${BASE}/me/saved-jobs`, { params: { page, limit } })
      .pipe(catchError((err) => throwError(() => err)));
  }

  /** How many applications I have under each status. */
  applicationCounts() {
    return this.http.get<ApiResponse<Record<string, number>>>(`${BASE}/me/applications/counts`);
  }

  /** A page of my applications, newest first; the answer's meta says how many there are in all. */
  myApplications(page = 1, limit = 100) {
    return this.http
      .get<ApiResponse<Application[]>>(`${BASE}/me/applications`, { params: { page, limit } })
      .pipe(catchError((err) => throwError(() => err)));
  }

  /** type: employment-types | work-modes | career-levels | categories | company-sizes */
  getMasterData(type: string) {
    return this.http
      .get<ApiResponse<MasterItem[]>>(`${BASE}/master/${type}`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  updateJob(jobId: string, body: Omit<JobCreateRequest, 'teamUsername'>) {
    return this.http
      .put<ApiResponse<JobDetail>>(`${BASE}/jobs/${jobId}`, body)
      .pipe(catchError((err) => throwError(() => err)));
  }

  setJobStatus(jobId: string, status: 'PUBLISHED' | 'CLOSED') {
    return this.http
      .patch<ApiResponse<JobDetail>>(`${BASE}/jobs/${jobId}/status`, { status })
      .pipe(catchError((err) => throwError(() => err)));
  }

  /** Opens the payment for promoting a job; the answer carries the payment page. */
  buyAd(jobId: string, input: AdInput) {
    return this.http.post<ApiResponse<Ad>>(`${BASE}/jobs/${jobId}/ads`, input);
  }

  deleteJob(jobId: string) {
    return this.http
      .delete<ApiResponse<unknown>>(`${BASE}/jobs/${jobId}`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  /** One page of the applicants under a tab, and how many there are under every tab. */
  jobApplicantPage(jobId: string, bucket: string, page: number, limit: number, find = '') {
    const params: Record<string, string | number> = { bucket, page, limit };
    if (find) params['find'] = find;
    return this.http.get<ApiResponse<ApplicantPage>>(`${BASE}/jobs/${jobId}/applicant-page`, { params });
  }

  jobApplicants(jobId: string) {
    return this.http
      .get<ApiResponse<Applicant[]>>(`${BASE}/jobs/${jobId}/applications`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  setApplicantStatus(jobId: string, applicationId: string, status: ApplicantStatus, message?: string) {
    return this.http
      .patch<ApiResponse<Applicant>>(`${BASE}/jobs/${jobId}/applications/${applicationId}`, { status, message })
      .pipe(catchError((err) => throwError(() => err)));
  }

  /** Moves an applicant on from the step they are at, to the offer after the last one. */
  applicationFeedback(applicationId: string) {
    return this.http.get<ApiResponse<ApplicationFeedback>>(`${BASE}/me/applications/${applicationId}/feedback`);
  }

  advanceApplicant(jobId: string, applicationId: string, from: string) {
    return this.http.post<ApiResponse<Applicant>>(`${BASE}/jobs/${jobId}/applications/${applicationId}/advance`, { from });
  }

  uploadOfferLetter(jobId: string, applicationId: string, file: File) {
    return this.http.put<ApiResponse<Applicant>>(`${BASE}/jobs/${jobId}/applications/${applicationId}/offer-letter`, fileBody(file));
  }

  uploadSignedOffer(applicationId: string, file: File) {
    return this.http.put<ApiResponse<unknown>>(`${BASE}/me/applications/${applicationId}/signed-offer`, fileBody(file));
  }

  decideOffer(applicationId: string, decision: 'ACCEPTED' | 'DECLINED') {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/me/applications/${applicationId}/offer-decision`, { decision });
  }

  offerFile(applicationId: string, kind: 'letter' | 'signed') {
    return this.http.get(`${BASE}/applications/${applicationId}/offer/${kind}`, { responseType: 'blob' });
  }

  autoApply() {
    return this.http.get<ApiResponse<AutoApply>>(`${BASE}/me/auto-apply`);
  }

  saveAutoApply(settings: Pick<AutoApply, 'enabled' | 'mode' | 'criteria'>) {
    return this.http.put<ApiResponse<AutoApply>>(`${BASE}/me/auto-apply`, settings);
  }

  approveAutoApply(jobId: string) {
    return this.http.post<ApiResponse<AutoApply>>(`${BASE}/me/auto-apply/jobs/${jobId}`, {});
  }

  withdrawApplication(applicationId: string) {
    return this.http
      .delete<ApiResponse<unknown>>(`${BASE}/me/applications/${applicationId}`)
      .pipe(catchError((err) => throwError(() => err)));
  }
}
