import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { db, propertyLocations } from '../backend/db/data';
import { activeAreas, areaPath } from '../backend/services/locations';

type Entry = { path: string; updated_at?: string };
type Content = { slug: string; updated_at: string };

function renderEntry({path, updated_at}: Entry) {
  const url = new URL(path, env.SITE_URL).href.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // SQLite CURRENT_TIMESTAMP is UTC. Omit dates for pages without a reliable edit time.
  const timestamp = updated_at?.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, '$1T$2Z');
  const date = timestamp && Number.isFinite(Date.parse(timestamp)) ? new Date(timestamp).toISOString() : '';
  return `<url><loc>${url}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`;
}

export const GET: APIRoute = async () => {
  const [blogs, programmes, properties] = await Promise.all([
    db().prepare('SELECT slug,updated_at FROM blog_posts WHERE published=1').all<Content>(),
    db().prepare('SELECT slug,updated_at FROM programmes WHERE enabled=1').all<Content>(),
    propertyLocations(),
  ]);
  const entries: Entry[] = [
    ...['/', '/properties', '/about', '/contact', '/privacy', '/blog', '/site-visit'].map(path => ({path})),
    ...blogs.results.map(row => ({path: '/blog/' + row.slug, updated_at: row.updated_at})),
    ...programmes.results.map(row => ({path: '/programmes/' + row.slug, updated_at: row.updated_at})),
    ...properties.map(row => ({path: '/properties/' + row.slug, updated_at: row.updated_at})),
    ...activeAreas(properties).map(area => ({path: areaPath(area.slug)})),
  ];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.map(renderEntry).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
