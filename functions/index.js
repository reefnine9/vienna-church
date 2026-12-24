import { featuredBulletinDate } from './_lib/service-dates.js';

// Cloudflare Pages: enforce the special bulletin on the homepage even when
// a visitor has an older cached version of the React application.
// Explicit ?date= links always bypass the redirect.
export async function onRequestGet(context) {
  const requestUrl = new URL(context.request.url);
  const featuredDate = featuredBulletinDate();

  if (featuredDate && !requestUrl.searchParams.has('date')) {
    requestUrl.searchParams.set('date', featuredDate);
    return new Response(null, {
      status: 302,
      headers: {
        Location: requestUrl.pathname + requestUrl.search,
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
        Vary: 'Cookie',
      },
    });
  }

  return context.next();
}
