/**
 * GitHub Device Flow helpers for DynamicBudget (E8-T2).
 *
 * Implements RFC 8628 (OAuth Device Authorization Grant) so that the
 * static app can authenticate users without a redirect URI or client_secret.
 *
 * Setup (one-time, app owner):
 *  1. Register a GitHub OAuth App at https://github.com/settings/developers
 *  2. Enable "Device flow" on the OAuth App settings page
 *  3. Set NEXT_PUBLIC_GITHUB_CLIENT_ID in your build/deployment environment
 *     - GitHub Pages: Settings → Variables → NEXT_PUBLIC_GITHUB_CLIENT_ID
 *     - Local dev: add to .env.local
 *
 * Requested scopes: gist (cloud budget sync) + read:user (profile display)
 *
 * All functions are pure async — no React, no side effects beyond fetch.
 */

/** Client ID from the registered GitHub OAuth App. Set via env var. */
export const GITHUB_CLIENT_ID = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID ?? '';

/** OAuth scopes requested: Gist for cloud sync, read:user for profile. */
export const GITHUB_DEVICE_SCOPES = 'gist read:user';

// ─── API response types ───────────────────────────────────────────────────────

export interface DeviceCodeResponse {
  device_code: string;
  /** 8-character code user enters at verification_uri. Format: XXXX-XXXX. */
  user_code: string;
  /** URL user visits to authorize (always https://github.com/login/device). */
  verification_uri: string;
  /** Seconds until device_code expires (typically 900s = 15 minutes). */
  expires_in: number;
  /** Polling interval in seconds (typically 5). */
  interval: number;
}

export type TokenPollResult =
  | { status: 'success'; access_token: string; scope: string }
  | { status: 'authorization_pending' }
  | { status: 'slow_down'; addSeconds: number }
  | { status: 'expired_token' }
  | { status: 'access_denied' }
  | { status: 'error'; message: string };

export interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
  email: string | null;
}

// ─── Step 1: Request device code ─────────────────────────────────────────────

/**
 * Request a device code from GitHub.
 * Shows `user_code` to the user; they enter it at `verification_uri`.
 *
 * @throws when the GitHub endpoint returns a non-2xx status or error body.
 */
export async function requestDeviceCode(clientId: string): Promise<DeviceCodeResponse> {
  const response = await fetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ client_id: clientId, scope: GITHUB_DEVICE_SCOPES }).toString(),
  });

  if (!response.ok) {
    throw new Error(`GitHub Device Code request failed: HTTP ${response.status}`);
  }

  const data = (await response.json()) as Record<string, string>;
  if (data.error) {
    throw new Error(data.error_description ?? data.error);
  }

  return {
    device_code: data.device_code,
    user_code: data.user_code,
    verification_uri: data.verification_uri,
    expires_in: Number(data.expires_in),
    interval: Number(data.interval),
  };
}

// ─── Step 2: Poll for token ───────────────────────────────────────────────────

/**
 * Poll GitHub once for the access token.
 *
 * Call on the interval returned by `requestDeviceCode`. On `slow_down`,
 * increase your interval by `addSeconds` before the next call.
 */
export async function pollForToken(
  clientId: string,
  deviceCode: string
): Promise<TokenPollResult> {
  let data: Record<string, string>;

  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        device_code: deviceCode,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      }).toString(),
    });

    if (!response.ok) {
      return { status: 'error', message: `HTTP ${response.status}` };
    }

    data = (await response.json()) as Record<string, string>;
  } catch (err) {
    return { status: 'error', message: err instanceof Error ? err.message : String(err) };
  }

  if (data.access_token) {
    return { status: 'success', access_token: data.access_token, scope: data.scope ?? '' };
  }

  switch (data.error) {
    case 'authorization_pending':
      return { status: 'authorization_pending' };
    case 'slow_down':
      return { status: 'slow_down', addSeconds: 5 };
    case 'expired_token':
      return { status: 'expired_token' };
    case 'access_denied':
      return { status: 'access_denied' };
    default:
      return {
        status: 'error',
        message: data.error_description ?? data.error ?? 'Unknown error from GitHub',
      };
  }
}

// ─── Step 3: Fetch user profile ───────────────────────────────────────────────

/**
 * Fetch the authenticated user's GitHub profile using the access token.
 *
 * @throws on non-2xx responses.
 */
export async function fetchGitHubUser(token: string): Promise<GitHubUser> {
  const response = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.v3+json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch GitHub user profile: HTTP ${response.status}`);
  }

  return response.json() as Promise<GitHubUser>;
}
