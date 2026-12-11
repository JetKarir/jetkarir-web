import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { Application } from '../../../models/interface/application.interface';

const BASE = `${environment.API_URL}api`;

@Injectable({ providedIn: 'root' })
export class CandidateService {
  private http = inject(HttpClient);

  getApplications() {
    return this.http
      .get<ApiResponse<Application[]>>(`${BASE}/v1/me/applications`)
      .pipe(catchError((err) => throwError(() => err)));
  }

  getApplicationTimeline(applicationId: string) {
    return this.http
      .get<ApiResponse<Application>>(`${BASE}/applications/${applicationId}/timeline`)
      .pipe(catchError((err) => throwError(() => err)));
  }
}
