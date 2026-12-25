import {MUNICIPALITY_PATH_PATTERN,PRIVATE_PATHS,noindexSource} from './lib/seo.js';
import {DOOR_REDIRECTS} from './lib/doors.js';
import {EN_PLACE_PATTERN} from './lib/en/paths.js';

// Accounts, admin, forms and private-token links are never indexed, also when
// the page itself is a client component without metadata.
const noindexHeaders=PRIVATE_PATHS.filter(p=>p!=='/api/').map(p=>({
 source:noindexSource(p),
 headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]
}));

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // The share cards (lib/og-card.jsx) read their fonts from disk.
  outputFileTracingIncludes: { '/og': ['./app/og/fonts/*.ttf'], '/og/[id]': ['./app/og/fonts/*.ttf'] },
  // Municipality pages share /pasakumi/[id] with event pages but are rebuilt every 6 hours,
  // not every hour (app/pasakumi/novads/[novads]/page.jsx). The address does not change.
  async rewrites() {
    return { beforeFiles: [
      { source: '/pasakumi/:novads(' + MUNICIPALITY_PATH_PATTERN + ')', destination: '/pasakumi/novads/:novads' },
      // The English town pages: only the known towns, so an unknown /en/… address stores nothing.
      { source: '/en/:place(' + EN_PLACE_PATTERN + ')', destination: '/en/places/:place' }
    ] };
  },
  // /turnīri → /turniri: the door pages as people write them.
  async redirects() { return DOOR_REDIRECTS; },
  async headers() {
    return [
      { source: '/iegult-vietu/:id', headers: [
        { key: 'Content-Security-Policy', value: "frame-ancestors https: http://localhost:*" },
        { key: 'X-Content-Type-Options', value: 'nosniff' }
      ] },
      { source: '/iegult/:id', headers: [
        { key: 'Content-Security-Policy', value: "frame-ancestors https: http://localhost:*" },
        { key: 'X-Content-Type-Options', value: 'nosniff' }
      ] },
      ...noindexHeaders,
      { source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
    ] }];
  }
};
export default nextConfig;
