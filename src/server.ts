import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { environment } from './env/environment';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

const SITE = 'https://jetkarir.com';

/** The sitemap lists the open jobs, so it is built when asked for. */
app.get('/sitemap.xml', async (_req, res) => {
  const entry = (path: string, updated?: string) =>
    `  <url><loc>${SITE}${path}</loc>${updated ? `<lastmod>${updated.slice(0, 10)}</lastmod>` : ''}</url>`;
  try {
    const response = await fetch(`${environment.API_URL}api/v1/public/job-addresses`);
    if (!response.ok) throw new Error(`jobs: ${response.status}`);
    const { data } = (await response.json()) as { data: { slug: string; updatedAt: string }[] };
    // the lists: all open jobs, and each city that has some
    const listing = await fetch(`${environment.API_URL}api/v1/public/job-list`);
    const cities = listing.ok ? ((await listing.json()) as { data: { cities: { slug: string }[] } }).data.cities : [];
    // people, companies and posts: a failure here leaves them out, the jobs still go out
    const addresses = async <T>(path: string): Promise<T[]> => {
      try {
        const answer = await fetch(`${environment.API_URL}api/v1/public/${path}`);
        return answer.ok ? ((await answer.json()) as { data: T[] }).data : [];
      } catch {
        return [];
      }
    };
    const [people, teams, posts] = await Promise.all([
      addresses<{ username: string; updatedAt: string }>('profile-addresses'),
      addresses<{ username: string; updatedAt: string }>('team-addresses'),
      addresses<{ id: string; updatedAt: string }>('post-addresses'),
    ]);
    const urls = [
      entry('/'),
      entry('/about'),
      entry('/auth/help'),
      entry('/auth/terms'),
      entry('/auth/privacy'),
      entry('/lowongan'),
      // only PUBLIC profiles are listed: the API leaves out the others
      ...people.map((p) => entry(`/@${p.username}`, p.updatedAt)),
      ...teams.map((t) => entry(`/teams/${t.username}`, t.updatedAt)),
      ...posts.map((p) => entry(`/posts/${p.id}`, p.updatedAt)),
      ...cities.map((c) => entry(`/lowongan/${c.slug}`)),
      ...data.map((j) => entry(`/jobs/${j.slug}`, j.updatedAt))];
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    );
  } catch (error) {
    console.error('sitemap', error);
    // better asked again later than answered with the jobs missing
    res.status(503).end();
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
