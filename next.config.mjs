import {MUNICIPALITY_PATH_PATTERN,PRIVATE_PATHS} from './lib/seo.js';

// Accounts, admin, forms and private-token links are never indexed, also when
// the page itself is a client component without metadata.
const noindexHeaders=PRIVATE_PATHS.filter(p=>p!=='/api/').map(p=>({
 source:p.replace(/\/$/,'')+'/:path*',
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
      { source: '/pasakumi/:novads(' + MUNICIPALITY_PATH_PATTERN + ')', destination: '/pasakumi/novads/:novads' }
    ] };
  },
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
