import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkReviewAccess } from './review-access.ts';

test('the hosted review gate requires configured credentials', () => {
  const original = process.env.DEMO_ACCESS_CODE;
  try {
    delete process.env.DEMO_ACCESS_CODE;
    assert.equal(checkReviewAccess(null)?.status, 503);

    process.env.DEMO_ACCESS_CODE = 'too-short';
    assert.equal(checkReviewAccess(null)?.status, 503);

    const code = 'fixture-code-used-only-for-tests';
    process.env.DEMO_ACCESS_CODE = code;
    const valid = Buffer.from('reviewer:' + code).toString('base64');
    const wrong = Buffer.from('reviewer:invalid').toString('base64');
    const challenge = checkReviewAccess(null);

    assert.equal(challenge?.status, 401);
    assert.match(challenge?.headers['WWW-Authenticate'] ?? '', /^Basic /);
    assert.equal(checkReviewAccess('Basic ' + wrong)?.status, 401);
    assert.equal(checkReviewAccess('Bearer ' + valid)?.status, 401);
    assert.equal(checkReviewAccess('Basic ' + valid), null);
  } finally {
    if (original === undefined) delete process.env.DEMO_ACCESS_CODE;
    else process.env.DEMO_ACCESS_CODE = original;
  }
});
