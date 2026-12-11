import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { HelpFaq, PremiumPlan } from '../../../models/interface/premium.interface';

const BASE = `${environment.API_URL}api/v1`;

export interface FeaturedJob {
  id: string;
  slug: string;
  title: string;
  companyName: string;
  logoUrl?: string;
  city?: string;
  workMode: string;
  employmentType: string;
  salaryMin?: number;
  salaryMax?: number;
  skills: string[];
  description: string;
}

/** What the landing page reads without signing in. */
@Injectable({ providedIn: 'root' })
export class LandingService {
  private http = inject(HttpClient);

  jobs() {
    return this.http.get<ApiResponse<FeaturedJob[]>>(`${BASE}/public/jobs`).pipe(map((r) => r.data));
  }

  plans() {
    return this.http.get<ApiResponse<PremiumPlan[]>>(`${BASE}/public/plans`).pipe(map((r) => r.data));
  }

  faqs() {
    return this.http.get<ApiResponse<HelpFaq[]>>(`${BASE}/help/faqs`, { params: { place: 'LANDING' } }).pipe(map((r) => r.data));
  }

  subscribe(email: string) {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/public/subscribers`, { email });
  }
}
