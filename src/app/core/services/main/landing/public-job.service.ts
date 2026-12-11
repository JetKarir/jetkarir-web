import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';

export interface PublicJobCard {
  slug: string;
  title: string;
  companyName: string;
  logoUrl?: string;
  city?: string;
  workMode: string;
  salaryMin?: number;
  salaryMax?: number;
}

export interface PublicJob {
  id: string;
  slug: string;
  title: string;
  company: { username: string; name: string; logoUrl?: string; verified: boolean };
  city?: string;
  province?: string;
  countryCode: string;
  workMode: string;
  employmentType: string;
  careerLevel?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryPeriod: string;
  description: string;
  responsibilities?: string;
  requirements?: string;
  benefits?: string;
  skills: string[];
  vacancyCount: number;
  publishedAt?: string;
  deadline?: string;
  closed: boolean;
  related: PublicJobCard[];
}

export interface PublicCity {
  name: string;
  slug: string;
  count: number;
}

export interface PublicJobList {
  items: PublicJobCard[];
  total: number;
  page: number;
  pages: number;
  city?: PublicCity;
  cities: PublicCity[];
}

@Injectable({ providedIn: 'root' })
export class PublicJobService {
  private http = inject(HttpClient);

  list(city: string, page: number) {
    const params: Record<string, string> = {};
    if (city) params['city'] = city;
    if (page > 1) params['page'] = String(page);
    return this.http
      .get<ApiResponse<PublicJobList>>(`${environment.API_URL}api/v1/public/job-list`, { params })
      .pipe(map((r) => r.data));
  }

  get(ref: string) {
    return this.http
      .get<ApiResponse<PublicJob>>(`${environment.API_URL}api/v1/public/jobs/${encodeURIComponent(ref)}`)
      .pipe(map((r) => r.data));
  }
}
