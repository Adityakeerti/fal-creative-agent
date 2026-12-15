import { next } from '@vercel/functions';
import { checkReviewAccess, reviewHeaders } from './server/review-access.ts';

export const config = { matcher: ['/', '/index.html'], runtime: 'nodejs' };

export default function middleware(request: Request) {
  const failure = checkReviewAccess(request.headers.get('authorization'));
  if (failure) {
    return new Response(failure.message, { status: failure.status, headers: failure.headers });
  }

  return next({ headers: reviewHeaders });
}
