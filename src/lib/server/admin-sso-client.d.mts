export type AdministratorSsoConfiguration = {
  issuer: string; clientId: string; clientSecret: string; subject: string;
  cookieSecret: string; cookieName: string; cookiePath: string;
  redirectUri: string; landingUri: string; localUserId: string | number;
};
export function loadAdminSsoConfig(filename?: string): AdministratorSsoConfiguration;
export function beginAdminSso(config: AdministratorSsoConfiguration): Promise<{location: string; cookie: string}>;
export function finishAdminSso(config: AdministratorSsoConfiguration, url: string, cookies: string): Promise<Record<string, unknown>>;
export function transactionCookie(config: AdministratorSsoConfiguration, value: string, clear?: boolean): string;
