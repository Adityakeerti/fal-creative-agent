import { createHash, timingSafeEqual } from 'node:crypto';

export const reviewHeaders = { 'Cache-Control': 'private, no-store', Vary: 'Authorization' };

type ReviewFailure = { status: 401 | 503; headers: Record<string, string>; message: string };

export function checkReviewAccess(authorization: string | null | undefined): ReviewFailure | null {
  const code = process.env.DEMO_ACCESS_CODE?.trim();
  if (!code || code.length < 24) {
    return {
      status: 503,
      headers: reviewHeaders,
      message: 'Review access has not been configured for this deployment.',
    };
  }

  const encoded = authorization?.match(/^Basic[ \t]+([A-Za-z0-9+/]{1,512}={0,2})$/i)?.[1];
  if (encoded) {
    const provided = createHash('sha256').update(Buffer.from(encoded, 'base64')).digest();
    const expected = createHash('sha256').update('reviewer:' + code).digest();
    if (timingSafeEqual(provided, expected)) return null;
  }

  return {
    status: 401,
    headers: { ...reviewHeaders, 'WWW-Authenticate': 'Basic realm="Stillroom review", charset="UTF-8"' },
    message: 'Sign in with the reviewer username and access code.',
  };
}
