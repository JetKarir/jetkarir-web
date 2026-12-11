import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { Country, SkillSearchResult } from '../../../models/interface/profile.interface';

const API = `${environment.API_URL}api/v1`;

/** Master data used by the profile forms. */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private http = inject(HttpClient);

  countries() {
    return this.http.get<ApiResponse<Country[]>>(`${API}/countries`).pipe(map((r) => r.data));
  }

  /** The skill a typed name stands for; a new, unverified one when nothing does. */
  addSkill(name: string) {
    return this.http.post<ApiResponse<SkillSearchResult>>(`${API}/skills`, { name }).pipe(map((r) => r.data));
  }

  searchSkills(q: string) {
    return this.http
      .get<ApiResponse<{ results: SkillSearchResult[] }>>(`${API}/skills/search`, {
        params: new HttpParams().set('q', q),
      })
      .pipe(map((r) => r.data.results));
  }
}
