import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { Ad, AdConfig, AdInput, CloseFriend, Post, PostAttachment, PostComment, PostImage, PostInput, PostStats, ReactionKind } from '../../../models/interface/post.interface';

const BASE = `${environment.API_URL}api/v1/posts`;

@Injectable({ providedIn: 'root' })
export class PostService {
  private http = inject(HttpClient);

  private list(url: string, params?: HttpParams) {
    return this.http.get<ApiResponse<Post[]>>(url, { params }).pipe(map((r) => r.data ?? []));
  }

  feed(before?: string) {
    return this.list(`${BASE}/feed`, before ? new HttpParams().set('before', before) : undefined);
  }

  byAuthor(username: string) {
    return this.list(BASE, new HttpParams().set('author', username));
  }

  byTeam(username: string) {
    return this.list(BASE, new HttpParams().set('team', username));
  }

  /** The Explore grid; `following` keeps only people I follow. */
  explore(q: string, following: boolean) {
    return this.list(`${BASE}/explore`, new HttpParams().set('q', q).set('following', following));
  }

  saved() {
    return this.list(`${BASE}/saved`);
  }

  get(id: string) {
    return this.http.get<ApiResponse<Post>>(`${BASE}/${id}`).pipe(map((r) => r.data));
  }

  create(input: PostInput) {
    return this.http.post<ApiResponse<Post>>(BASE, input).pipe(map((r) => r.data));
  }

  update(id: string, input: PostInput) {
    return this.http.put<ApiResponse<Post>>(`${BASE}/${id}`, input).pipe(map((r) => r.data));
  }

  remove(id: string) {
    return this.http.delete(`${BASE}/${id}`);
  }

  uploadImage(file: File) {
    const body = new FormData();
    body.set('file', file, file.name);
    return this.http.post<ApiResponse<PostImage>>(`${BASE}/images`, body).pipe(map((r) => r.data));
  }

  uploadFile(file: File) {
    const body = new FormData();
    body.set('file', file, file.name);
    return this.http.post<ApiResponse<PostAttachment>>(`${BASE}/files`, body).pipe(map((r) => r.data));
  }

  hashtags(q: string) {
    return this.http.get<ApiResponse<string[]>>(`${BASE}/hashtags`, { params: new HttpParams().set('q', q) }).pipe(map((r) => r.data ?? []));
  }

  closeFriends() {
    return this.http.get<ApiResponse<CloseFriend[]>>(`${BASE}/close-friends`).pipe(map((r) => r.data ?? []));
  }

  setCloseFriend(userId: string, on: boolean) {
    const url = `${BASE}/close-friends/${userId}`;
    return on ? this.http.put(url, {}) : this.http.delete(url);
  }

  stats(id: string) {
    return this.http.get<ApiResponse<PostStats>>(`${BASE}/${id}/stats`).pipe(map((r) => r.data));
  }

  adConfig() {
    return this.http.get<ApiResponse<AdConfig>>(`${BASE}/ads/config`).pipe(map((r) => r.data));
  }

  buyAd(id: string, input: AdInput) {
    return this.http.post<ApiResponse<Ad>>(`${BASE}/${id}/ads`, input).pipe(map((r) => r.data));
  }

  syncAd(adId: string) {
    return this.http.post<ApiResponse<Ad>>(`${BASE}/ads/${adId}/sync`, {}).pipe(map((r) => r.data));
  }

  react(id: string, kind: ReactionKind, on: boolean) {
    const url = `${BASE}/${id}/reactions/${kind}`;
    return on ? this.http.put(url, {}) : this.http.delete(url);
  }

  comments(id: string) {
    return this.http.get<ApiResponse<PostComment[]>>(`${BASE}/${id}/comments`).pipe(map((r) => r.data ?? []));
  }

  comment(id: string, body: string) {
    return this.http.post<ApiResponse<PostComment[]>>(`${BASE}/${id}/comments`, { body }).pipe(map((r) => r.data ?? []));
  }

  deleteComment(id: string, commentId: string) {
    return this.http.delete(`${BASE}/${id}/comments/${commentId}`);
  }

  report(id: string, reason: string) {
    return this.http.post(`${BASE}/${id}/report`, { reason });
  }
}
