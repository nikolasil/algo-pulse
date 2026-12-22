import type { MetadataRoute } from 'next';
import { SITE_URL } from './site';

const ROUTES = [
  '',
  '/algorithms/sorting',
  '/algorithms/searching',
  '/algorithms/pathfinding',
  '/structures/trees',
  '/structures/graphs',
  '/structures/linked-list',
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((route) => ({ url: `${SITE_URL}${route}` }));
}
