import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { Post } from '../../../models/interface/post.interface';
import { PublicProfile } from '../../../models/interface/profile.interface';
import { Team } from '../../../models/interface/team.interface';

/** Profiles, companies and posts as someone who is not signed in sees them. */
@Injectable({ providedIn: 'root' })
export class PublicPageService {
  private http = inject(HttpClient);
  private base = `${environment.API_URL}api/v1`;

  profile(username: string) {
    return this.http.get<ApiResponse<PublicProfile>>(`${this.base}/profiles/${encodeURIComponent(username)}`).pipe(map((r) => r.data));
  }

  team(username: string) {
    return this.http.get<ApiResponse<Team>>(`${this.base}/public/teams/${encodeURIComponent(username)}`).pipe(map((r) => r.data));
  }

  post(id: string) {
    return this.http.get<ApiResponse<Post>>(`${this.base}/public/posts/${encodeURIComponent(id)}`).pipe(map((r) => r.data));
  }
}
