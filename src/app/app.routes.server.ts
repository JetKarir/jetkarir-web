import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'home', renderMode: RenderMode.Client },
  { path: 'notif', renderMode: RenderMode.Client },
  { path: 'jobs/new', renderMode: RenderMode.Client },
  { path: 'jobs/search', renderMode: RenderMode.Client },
  // job pages are read by search engines and link previews
  { path: 'jobs/:ref', renderMode: RenderMode.Server },
  // read by search engines, so the page and its tags are rendered on the server
  { path: 'about', renderMode: RenderMode.Server },
  { path: 'auth/help', renderMode: RenderMode.Server },
  { path: 'auth/terms', renderMode: RenderMode.Server },
  { path: 'auth/privacy', renderMode: RenderMode.Server },
  { path: 'lowongan', renderMode: RenderMode.Server },
  { path: 'lowongan/:city', renderMode: RenderMode.Server },
  // what people and companies chose to show, read by search engines
  { path: 'teams/:username', renderMode: RenderMode.Server },
  { path: 'posts/:id', renderMode: RenderMode.Server },
  // every other page of the app, behind sign-in, is drawn in the browser
  { path: 'login', renderMode: RenderMode.Client },
  { path: 'register', renderMode: RenderMode.Client },
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'explore', renderMode: RenderMode.Client },
  { path: 'chat', renderMode: RenderMode.Client },
  { path: 'help', renderMode: RenderMode.Client },
  { path: 'premium', renderMode: RenderMode.Client },
  { path: 'saved', renderMode: RenderMode.Client },
  { path: 'applications', renderMode: RenderMode.Client },
  { path: 'notifications', renderMode: RenderMode.Client },
  { path: 'edit-profile', renderMode: RenderMode.Client },
  { path: 'setting', renderMode: RenderMode.Client },
  { path: 'teams', renderMode: RenderMode.Client },
  { path: 'jobs', renderMode: RenderMode.Client },
  // one segment starting with @ is a profile: it follows the person's privacy setting
  { path: ':username', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Client },
];
