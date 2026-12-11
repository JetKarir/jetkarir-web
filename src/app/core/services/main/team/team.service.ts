import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import {
  MemberStatus,
  Team,
  TeamInput,
  TeamMember,
  TeamRole,
  TeamSummary,
} from '../../../models/interface/team.interface';

const API = `${environment.API_URL}api/v1`;

/** Team endpoints: profile, members, invitations and images. */
@Injectable({ providedIn: 'root' })
export class TeamService {
  private http = inject(HttpClient);

  private url(username: string, path = '') {
    return `${API}/teams/${encodeURIComponent(username)}${path}`;
  }

  /** The teams the signed-in user belongs to. */
  mine() {
    return this.http.get<ApiResponse<{ teams: TeamSummary[] }>>(`${API}/me/teams`).pipe(map((r) => r.data.teams));
  }

  /** Teams matching q (all when empty), each with the user's membership. */
  search(q: string) {
    return this.http
      .get<ApiResponse<{ teams: TeamSummary[] }>>(`${API}/teams`, { params: new HttpParams().set('q', q) })
      .pipe(map((r) => r.data.teams));
  }

  get(username: string) {
    return this.http.get<ApiResponse<Team>>(this.url(username)).pipe(map((r) => r.data));
  }

  create(body: TeamInput) {
    return this.http.post<ApiResponse<Team>>(`${API}/teams`, body).pipe(map((r) => r.data));
  }

  patch(username: string, body: TeamInput) {
    return this.http.patch<ApiResponse<Team>>(this.url(username), body).pipe(map((r) => r.data));
  }

  usernameAvailable(username: string) {
    return this.http
      .get<ApiResponse<{ available: boolean }>>(`${API}/team-usernames/${encodeURIComponent(username)}/availability`)
      .pipe(map((r) => r.data.available));
  }

  uploadImage(username: string, kind: 'avatar' | 'cover', file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.put<ApiResponse<{ url: string }>>(this.url(username, `/${kind}`), form).pipe(map((r) => r.data.url));
  }

  deleteImage(username: string, kind: 'avatar' | 'cover') {
    return this.http.delete<ApiResponse<null>>(this.url(username, `/${kind}`));
  }

  follow(username: string, follow: boolean) {
    const url = this.url(username, '/follow');
    return (follow ? this.http.put<ApiResponse<Team>>(url, {}) : this.http.delete<ApiResponse<Team>>(url)).pipe(map((r) => r.data));
  }

  join(username: string) {
    return this.http
      .post<ApiResponse<{ status: MemberStatus }>>(this.url(username, '/join'), {})
      .pipe(map((r) => r.data.status));
  }

  leave(username: string) {
    return this.http.post<ApiResponse<null>>(this.url(username, '/leave'), {});
  }

  members(username: string, status: MemberStatus = 'ACTIVE', q = '') {
    return this.http
      .get<ApiResponse<{ members: TeamMember[] }>>(this.url(username, '/members'), {
        params: new HttpParams().set('status', status).set('q', q),
      })
      .pipe(map((r) => r.data.members));
  }

  /** Change a role, or accept a pending request (status ACTIVE). */
  updateMember(username: string, userId: string, change: { role?: TeamRole; status?: 'ACTIVE' }) {
    return this.http.patch<ApiResponse<TeamMember>>(this.url(username, `/members/${userId}`), change).pipe(map((r) => r.data));
  }

  /** Remove a member or decline a pending request. */
  removeMember(username: string, userId: string) {
    return this.http.delete<ApiResponse<null>>(this.url(username, `/members/${userId}`));
  }

  invite(username: string, email: string, role: TeamRole) {
    return this.http.post<ApiResponse<{ email: string }>>(this.url(username, '/invites'), { email, role });
  }

  /** The token of the team's shareable invite link. */
  inviteToken(username: string) {
    return this.http.get<ApiResponse<{ token: string }>>(this.url(username, '/invite-link')).pipe(map((r) => r.data.token));
  }

  acceptInvite(token: string) {
    return this.http
      .post<ApiResponse<{ teamUsername: string; status: MemberStatus }>>(`${API}/team-invites/${token}/accept`, {})
      .pipe(map((r) => r.data));
  }
}
