import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { Account,
  EmailChange, BlockedUser, DeviceSession, TwoFactorSetup, TwoFactorStatus } from '../../../models/interface/settings.interface';

const API = `${environment.API_URL}api/v1/me`;

/** Account (sign-in info), signed-in devices and blocked users of the Settings page. */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private http = inject(HttpClient);

  getAccount() {
    return this.http.get<ApiResponse<Account>>(`${API}/account`).pipe(map((r) => r.data));
  }

  updatePhone(phone: string | null) {
    return this.http.put<ApiResponse<Account>>(`${API}/account/phone`, { phone }).pipe(map((r) => r.data));
  }

  emailChangeStatus() {
    return this.http.get<ApiResponse<EmailChange>>(`${API}/account/email-change`).pipe(map((r) => r.data));
  }

  /** Starts an email change: a code goes to the CURRENT email. */
  requestEmailChange(newEmail: string, currentPassword: string) {
    return this.http
      .post<ApiResponse<EmailChange>>(`${API}/account/email-change`, { newEmail, currentPassword })
      .pipe(map((r) => r.data));
  }

  /** Verifies the code of the current step (current email first, then the new one). */
  verifyEmailChange(code: string) {
    return this.http
      .post<ApiResponse<EmailChange>>(`${API}/account/email-change/verify`, { code })
      .pipe(map((r) => r.data));
  }

  resendEmailChange() {
    return this.http.post<ApiResponse<EmailChange>>(`${API}/account/email-change/resend`, {}).pipe(map((r) => r.data));
  }

  cancelEmailChange() {
    return this.http.delete<ApiResponse<null>>(`${API}/account/email-change`);
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.put<ApiResponse<null>>(`${API}/account/password`, { currentPassword, newPassword });
  }

  deactivate(password: string) {
    return this.http.post<ApiResponse<null>>(`${API}/account/deactivate`, { password });
  }

  deleteAccount(password: string, confirm: string) {
    return this.http.post<ApiResponse<null>>(`${API}/account/delete`, { password, confirm });
  }

  listSessions() {
    return this.http.get<ApiResponse<DeviceSession[]>>(`${API}/sessions`).pipe(map((r) => r.data));
  }

  revokeSession(id: string) {
    return this.http.delete<ApiResponse<null>>(`${API}/sessions/${id}`);
  }

  revokeOtherSessions() {
    return this.http
      .delete<ApiResponse<{ revoked: number }>>(`${API}/sessions`)
      .pipe(map((r) => r.data.revoked));
  }

  listBlocked() {
    return this.http.get<ApiResponse<BlockedUser[]>>(`${API}/blocked`).pipe(map((r) => r.data));
  }

  block(username: string) {
    return this.http.post<ApiResponse<BlockedUser>>(`${API}/blocked`, { username }).pipe(map((r) => r.data));
  }

  unblock(userId: string) {
    return this.http.delete<ApiResponse<null>>(`${API}/blocked/${userId}`);
  }

  twoFactorStatus() {
    return this.http.get<ApiResponse<TwoFactorStatus>>(`${API}/two-factor`).pipe(map((r) => r.data));
  }

  twoFactorSetup() {
    return this.http.post<ApiResponse<TwoFactorSetup>>(`${API}/two-factor/setup`, {}).pipe(map((r) => r.data));
  }

  /** Turns two-step verification on and returns the recovery codes (shown once). */
  twoFactorEnable(code: string) {
    return this.http
      .post<ApiResponse<{ recoveryCodes: string[] }>>(`${API}/two-factor/enable`, { code })
      .pipe(map((r) => r.data.recoveryCodes));
  }

  twoFactorDisable(password: string, code: string) {
    return this.http.post<ApiResponse<null>>(`${API}/two-factor/disable`, { password, code });
  }
}
