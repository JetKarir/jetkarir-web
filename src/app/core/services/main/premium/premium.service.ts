import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { HelpFaq, PayMethod, PlanOrder, PremiumOverview } from '../../../models/interface/premium.interface';

const BASE = `${environment.API_URL}api/v1/premium`;

@Injectable({ providedIn: 'root' })
export class PremiumService {
  private http = inject(HttpClient);

  overview() {
    return this.http.get<ApiResponse<PremiumOverview>>(BASE).pipe(map((r) => r.data));
  }

  buy(plan: string, method: PayMethod) {
    return this.http.post<ApiResponse<PlanOrder>>(`${BASE}/orders`, { plan, method }).pipe(map((r) => r.data));
  }

  /** The questions of the Help Center. */
  faqs() {
    return this.http.get<ApiResponse<HelpFaq[]>>(`${environment.API_URL}api/v1/help/faqs`).pipe(map((r) => r.data));
  }

  sync(orderId: string) {
    return this.http.post<ApiResponse<PlanOrder>>(`${BASE}/orders/${orderId}/sync`, {}).pipe(map((r) => r.data));
  }
}
