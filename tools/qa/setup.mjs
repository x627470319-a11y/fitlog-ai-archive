import { randomBytes } from 'node:crypto';

export function localBase(value = 'http://127.0.0.1:3320/fitlog') {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) ||
      !['127.0.0.1', 'localhost'].includes(url.hostname) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error('QA requires a loopback URL for an isolated test instance.');
  }
  return url.href.replace(/\/+$/, '');
}

export async function setupTestAdmin(request, base) {
  const url = localBase(base) + '/api/auth/setup';
  const options = {
    maxRedirects: 0,
    data: {
      email: 'qa-admin@example.invalid',
      password: randomBytes(24).toString('base64url'),
      name: '本地管理员',
    },
  };
  let response = await request.post(url, options);
  // Two parallel workers can race between the empty DB check and user creation.
  // The API maps a database constraint error to 400. A single retry observes the initialized database without masking persistent errors.
  if ([400, 500].includes(response.status())) response = await request.post(url, options);
  // A database already initialized by another run needs no new account.
  if (![201, 409].includes(response.status())) {
    throw new Error('QA setup failed with HTTP ' + response.status());
  }
}
