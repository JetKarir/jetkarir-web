import { inject } from '@angular/core';
import { Route, Router, Routes, UrlSegment } from '@angular/router';
import { publicGuard, authMatch, publicMatch } from './core/guards/auth.guard';
import { isJobRef } from './core/utils/job-ref';

const atUsernameMatch = (_route: Route, segments: UrlSegment[]) =>
  (segments[0]?.path ?? '').startsWith('@');

const toJobSearch = () => inject(Router).createUrlTree(['/jobs'], { queryParams: { tab: 'find' } });

export const routes: Routes = [
  /* ── Main App (with app navbar, requires login) ── */
  {
    path: '',
    canMatch: [authMatch],
    loadComponent: () =>
      import('./shared/layouts/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/main/home/home').then((m) => m.HomePage),
      },
      {
        path: 'home',
        redirectTo: '',
        pathMatch: 'full',
      },
      {
        path: 'explore',
        loadComponent: () => import('./pages/main/explore/explore').then((m) => m.ExplorePage),
      },
      { path: 'notifications', redirectTo: 'notif', pathMatch: 'full' },
      {
        path: 'jobs',
        children: [
          {
            path: '',
            loadComponent: () => import('./pages/main/applications/applications').then((m) => m.ApplicationsPage),
          },
          { path: 'search', redirectTo: '/jobs?tab=find', pathMatch: 'full' },
          {
            path: 'new',
            loadComponent: () => import('./pages/main/hiring-editor/hiring-editor').then((m) => m.HiringEditorPage),
          },
          {
            path: ':id/edit',
            loadComponent: () => import('./pages/main/hiring-editor/hiring-editor').then((m) => m.HiringEditorPage),
          },
          {
            path: ':id/manage',
            loadComponent: () => import('./pages/main/job-manage/job-manage').then((m) => m.JobManagePage),
          },
          {
            // old links and notifications
            path: ':id/applicants',
            redirectTo: ({ params }) => inject(Router).createUrlTree(['/jobs', params['id'], 'manage'], { queryParams: { tab: 'applied' } }),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./pages/main/job-detail/job-detail').then((m) => m.JobDetailPage),
          },
        ],
      },
      {
        path: 'posts/new',
        loadComponent: () => import('./pages/main/post-editor/post-editor').then((m) => m.PostEditorPage),
      },
      {
        path: 'teams/:username/posts/new',
        loadComponent: () => import('./pages/main/post-editor/post-editor').then((m) => m.PostEditorPage),
      },
      {
        path: 'posts/:id/edit',
        loadComponent: () => import('./pages/main/post-editor/post-editor').then((m) => m.PostEditorPage),
      },
      {
        path: 'posts/:id/manage',
        loadComponent: () => import('./pages/main/post-manage/post-manage').then((m) => m.PostManagePage),
      },
      {
        path: 'posts/:id',
        loadComponent: () => import('./pages/main/post-detail/post-detail').then((m) => m.PostDetailPage),
      },
      {
        path: 'help',
        loadComponent: () => import('./pages/main/help-center/help-center').then((m) => m.HelpCenterPage),
      },
      {
        path: 'premium',
        loadComponent: () => import('./pages/main/premium/premium').then((m) => m.PremiumPage),
      },
      {
        path: 'saved',
        loadComponent: () => import('./pages/main/saved/saved').then((m) => m.SavedPage),
      },
      { path: 'applications', redirectTo: 'jobs', pathMatch: 'full' },
      // the public job lists; signed in, the search tab does that job
      // (a guard, not redirectTo: the server turns plain redirects into answers for everybody)
      { path: 'lowongan', pathMatch: 'full', canActivate: [toJobSearch], children: [] },
      { path: 'lowongan/:city', pathMatch: 'full', canActivate: [toJobSearch], children: [] },
      {
        path: 'notif',
        loadComponent: () =>
          import('./pages/main/notif/notif').then((m) => m.NotificationsPage),
      },
      {
        path: 'edit-profile',
        loadComponent: () =>
          import('./pages/main/edit-profile/edit-profile').then((m) => m.EditProfilePage),
      },
      {
        path: 'setting',
        children: [
          { path: '', redirectTo: 'account', pathMatch: 'full' },
          {
            path: ':category',
            loadComponent: () => import('./pages/main/setting/setting').then((m) => m.SettingPage),
          },
        ],
      },
      {
        path: 'teams',
        children: [
          {
            path: '',
            loadComponent: () => import('./pages/main/teams/team-list/team-list').then((m) => m.TeamListPage),
          },
          {
            path: 'new',
            loadComponent: () => import('./pages/main/teams/team-form/team-form').then((m) => m.TeamFormPage),
          },
          {
            path: 'search',
            loadComponent: () => import('./pages/main/teams/team-search/team-search').then((m) => m.TeamSearchPage),
          },
          {
            path: 'invite/:token',
            loadComponent: () => import('./pages/main/teams/team-invite/team-invite').then((m) => m.TeamInvitePage),
          },
          {
            path: ':username/hiring/new',
            loadComponent: () => import('./pages/main/hiring-editor/hiring-editor').then((m) => m.HiringEditorPage),
          },
          {
            path: ':username/manage',
            loadComponent: () => import('./pages/main/teams/team-manage/team-manage').then((m) => m.TeamManagePage),
          },
          {
            path: ':username/edit',
            loadComponent: () => import('./pages/main/teams/team-form/team-form').then((m) => m.TeamFormPage),
          },
          {
            path: ':username',
            loadComponent: () => import('./pages/main/teams/team-profile/team-profile').then((m) => m.TeamProfilePage),
          },
        ],
      },
      {
        path: ':username',
        canMatch: [atUsernameMatch],
        loadComponent: () => import('./pages/main/profile/profile').then((m) => m.ProfilePage),
      },
      {
        path: 'chat',
        loadComponent: () => import('./pages/main/chat/chat').then((m) => m.ChatPage),
      },
      {
        path: '**',
        loadComponent: () =>
          import('./pages/main/not-found/not-found').then((m) => m.NotFoundPage),
      },
    ],
  },

  /* ── Landing (with landing navbar) ── */
  {
    path: '',
    canMatch: [publicMatch],
    loadComponent: () =>
      import('./shared/layouts/landing-layout/landing-layout').then((m) => m.LandingLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/landing/home/landing').then((m) => m.LandingPage),
      },
      {
        path: 'lowongan',
        loadComponent: () => import('./pages/landing/jobs/job-list').then((m) => m.JobListPage),
      },
      {
        path: 'lowongan/:city',
        loadComponent: () => import('./pages/landing/jobs/job-list').then((m) => m.JobListPage),
      },
      {
        // signed in, these open inside the app (see ':username', 'teams' and 'posts' above)
        path: ':username',
        canMatch: [atUsernameMatch],
        loadComponent: () => import('./pages/landing/public/public-profile').then((m) => m.PublicProfilePage),
      },
      {
        path: 'teams/:username',
        canMatch: [(_route: Route, segments: UrlSegment[]) => !['new', 'search'].includes(segments[1]?.path ?? '')],
        loadComponent: () => import('./pages/landing/public/public-team').then((m) => m.PublicTeamPage),
      },
      {
        path: 'posts/:id',
        canMatch: [(_route: Route, segments: UrlSegment[]) => segments[1]?.path !== 'new'],
        loadComponent: () => import('./pages/landing/public/public-post').then((m) => m.PublicPostPage),
      },
      {
        // signed in, the same address opens inside the app (see 'jobs' above)
        path: 'jobs/:ref',
        canMatch: [(_route: Route, segments: UrlSegment[]) => isJobRef(segments[1]?.path)],
        loadComponent: () => import('./pages/landing/job/public-job').then((m) => m.PublicJobPage),
      },
    ],
  },

  /* ── Public landing pages (no auth guard) ── */
  {
    path: '',
    loadComponent: () =>
      import('./shared/layouts/landing-layout/landing-layout').then((m) => m.LandingLayout),
    children: [
      {
        path: 'about',
        loadComponent: () => import('./pages/landing/about/about').then((m) => m.AboutPage),
      },
    ],
  },

  /* ── Auth (centered card, no navbar) ── */
  {
    path: '',
    loadComponent: () =>
      import('./shared/layouts/auth-layout/auth-layout').then((m) => m.AuthLayout),
    canActivate: [publicGuard],
    children: [
      {
        path: 'login',
        loadComponent: () => import('./pages/auth/login/login').then((m) => m.LoginPage),
      },
      {
        path: 'register',
        loadComponent: () => import('./pages/auth/register/register').then((m) => m.RegisterPage),
      },
      {
        path: 'admin',
        loadComponent: () =>
          import('./pages/auth/admin-login/admin-login').then((m) => m.AdminLoginPage),
      },
    ],
  },
  /* ── Auth routes requiring unauthenticated state ── */
  {
    path: 'auth',
    canMatch: [publicMatch],
    loadComponent: () =>
      import('./shared/layouts/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      { path: '', redirectTo: '/login', pathMatch: 'full' },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./pages/auth/forgot-password/forgot-password').then((m) => m.ForgotPasswordPage),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./pages/auth/reset-password/reset-password').then((m) => m.ResetPasswordPage),
      },
    ],
  },

  /* ── Auth routes accessible to all users ── */
  {
    path: 'auth',
    loadComponent: () =>
      import('./shared/layouts/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'verify-email',
        loadComponent: () =>
          import('./pages/auth/verify-email/verify-email').then((m) => m.VerifyEmailPage),
      },
      {
        path: 'terms',
        loadComponent: () => import('./pages/auth/terms/terms').then((m) => m.TermsPage),
      },
      {
        path: 'privacy',
        loadComponent: () => import('./pages/auth/privacy/privacy').then((m) => m.PrivacyPage),
      },
      {
        path: 'help',
        loadComponent: () => import('./pages/auth/help/help').then((m) => m.HelpPage),
      },
    ],
  },

  /* ── Auth 404 (unauthenticated users on unknown paths) ── */
  {
    path: '',
    canMatch: [publicMatch],
    loadComponent: () =>
      import('./shared/layouts/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: '**',
        loadComponent: () =>
          import('./pages/auth/not-found/not-found').then((m) => m.AuthNotFoundPage),
      },
    ],
  },

];

