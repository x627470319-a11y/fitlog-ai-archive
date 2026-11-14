import { NextRequest, NextResponse } from 'next/server';
import { beginAdminSso, finishAdminSso, loadAdminSsoConfig, transactionCookie } from './admin-sso-client.mjs';
import { createSession, getUserByEmail, setSessionCookie } from './auth';

export async function startAdministratorSso() {
  try {
    const config = loadAdminSsoConfig();
    const transaction = await beginAdminSso(config);
    const response = NextResponse.redirect(transaction.location, 302);
    response.headers.append('Set-Cookie', transaction.cookie);
    response.headers.set('Cache-Control', 'no-store, private');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  } catch (error) {
    console.error('Administrator SSO start:', error instanceof Error ? error.name : 'Error');
    return new NextResponse('统一管理员登录暂时不可用。', {status: 503});
  }
}

export async function finishAdministratorSso(request: NextRequest) {
  const config = loadAdminSsoConfig();
  try {
    await finishAdminSso(config, request.url, request.headers.get('cookie') || '');
    const user = getUserByEmail('admin');
    if (!user || String(user.id) !== String(config.localUserId) || user.role !== 'admin' || user.status !== 'active') {
      throw new Error('Administrator binding changed');
    }
    const session = createSession(user.id, request.headers.get('user-agent') || '');
    const response = NextResponse.redirect(config.landingUri, 302);
    setSessionCookie(response, session.token, session.expiresAt);
    response.headers.append('Set-Cookie', transactionCookie(config, '', true));
    response.headers.set('Cache-Control', 'no-store, private');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  } catch (error) {
    console.error('Administrator SSO callback:', error instanceof Error ? error.name : 'Error');
    return new NextResponse('统一管理员登录校验失败，请重新开始登录。', {status: 403, headers: {
      'Set-Cookie': transactionCookie(config, '', true), 'Cache-Control': 'no-store, private', 'Referrer-Policy': 'no-referrer'
    }});
  }
}
