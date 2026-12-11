import { I18nService } from '../../../i18n/i18n.service';
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, tap } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import {
  AiTarget,
  Certification,
  Education,
  Experience,
  Language,
  MyProfile,
  Project,
  ProfilePatch,
  PublicProfile,
  SectionPreference,
  Skill,
} from '../../../models/interface/profile.interface';

const API = `${environment.API_URL}api/v1`;

export interface Suggestion {
  userId: string;
  name: string;
  username: string;
  headline?: string;
  avatarUrl?: string;
  followsMe: boolean;
  mutual: number;
}

/** Profile, Edit Profile and section endpoints (see jetkarir-api docs/specs/profile-edit.md). */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);

  /** The signed-in user's avatar, shared so the navbar follows edits and Google imports. */
  readonly myAvatarUrl = signal<string | null>(null);

  getMine() {
    return this.http.get<ApiResponse<MyProfile>>(`${API}/me/profile`).pipe(
      map((r) => r.data),
      tap((p) => this.myAvatarUrl.set(p.avatarUrl ?? null)),
    );
  }

  getPublic(username: string) {
    return this.http
      .get<ApiResponse<PublicProfile>>(`${API}/profiles/${encodeURIComponent(username)}`)
      .pipe(map((r) => r.data));
  }

  patch(body: ProfilePatch) {
    return this.http.patch<ApiResponse<MyProfile>>(`${API}/me/profile`, body).pipe(map((r) => r.data));
  }

  usernameAvailable(username: string) {
    return this.http
      .get<ApiResponse<{ available: boolean }>>(
        `${API}/usernames/${encodeURIComponent(username)}/availability`,
      )
      .pipe(map((r) => r.data.available));
  }

  saveSections(sections: SectionPreference[]) {
    return this.http.put<ApiResponse<null>>(`${API}/me/profile/sections`, {
      sections: sections.map(({ key, visible }) => ({ key, visible })),
    });
  }

  saveExperiences(experiences: Experience[]) {
    return this.http
      .put<ApiResponse<{ experiences: Experience[] }>>(`${API}/me/experiences`, { experiences })
      .pipe(map((r) => r.data.experiences));
  }

  saveEducations(educations: Education[]) {
    return this.http
      .put<ApiResponse<{ educations: Education[] }>>(`${API}/me/educations`, { educations })
      .pipe(map((r) => r.data.educations));
  }

  saveCertifications(certifications: Certification[]) {
    return this.http
      .put<ApiResponse<{ certifications: Certification[] }>>(`${API}/me/certifications`, {
        certifications,
      })
      .pipe(map((r) => r.data.certifications));
  }

  saveProjects(projects: Project[]) {
    return this.http
      .put<ApiResponse<{ projects: Project[] }>>(`${API}/me/projects`, { projects })
      .pipe(map((r) => r.data.projects));
  }

  saveLanguages(languages: Language[]) {
    return this.http
      .put<ApiResponse<{ languages: Language[] }>>(`${API}/me/languages`, { languages })
      .pipe(map((r) => r.data.languages));
  }

  saveSkills(skills: Skill[]) {
    return this.http
      .put<ApiResponse<{ skills: Skill[] }>>(`${API}/me/skills`, {
        skills: skills.map(({ skillId, customName, proficiencyLevel, yearsExperience }) => ({
          skillId,
          customName,
          proficiencyLevel,
          yearsExperience,
        })),
      })
      .pipe(map((r) => r.data.skills));
  }

  /** Reads a CV with AI. The file is kept, the profile is not changed. */
  parseCv(file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ApiResponse<MyProfile>>(`${API}/me/resumes/parse`, form).pipe(map((r) => r.data));
  }

  uploadImage(kind: 'avatar' | 'cover', file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http
      .put<ApiResponse<{ url: string }>>(`${API}/me/${kind}`, form)
      .pipe(map((r) => r.data.url));
  }

  deleteImage(kind: 'avatar' | 'cover') {
    return this.http.delete<ApiResponse<null>>(`${API}/me/${kind}`);
  }

  /** AI suggestion for one box; `item` is that box as typed, saved or not. Nothing is saved. */
  suggest(target: AiTarget, item?: object, inputText?: string) {
    return this.http
      .post<ApiResponse<{ description?: string; skills?: Skill[] }>>(`${API}/me/ai/suggestions`, {
        target,
        item,
        inputText,
        lang: this.i18n.lang(),
      })
      .pipe(map((r) => r.data));
  }

  /** People the signed-in user may want to follow. */
  /** People search of Explore. */
  people(q: string) {
    return this.http
      .get<ApiResponse<Suggestion[]>>(`${API}/social/people`, { params: { q } })
      .pipe(map((r) => r.data));
  }

  suggestions(limit: number) {
    return this.http
      .get<ApiResponse<Suggestion[]>>(`${API}/social/suggestions`, { params: { limit } })
      .pipe(map((res) => res.data ?? []));
  }

  follow(userId: string) {
    return this.http.post<ApiResponse<unknown>>(`${API}/social/connections/${userId}`, {});
  }

  unfollow(userId: string) {
    return this.http.delete<ApiResponse<unknown>>(`${API}/social/connections/${userId}`);
  }
}
