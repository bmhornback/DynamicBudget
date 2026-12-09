'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { AuthUser } from '@/types/budget';
import {
  GITHUB_CLIENT_ID,
  fetchGitHubUser,
  pollForToken,
  requestDeviceCode,
} from '@/lib/githubDeviceFlow';
import { clearAuthUser, saveAuthUser } from '@/lib/storage';

// ─── State machine ────────────────────────────────────────────────────────────

type SignInPhase =
  | { phase: 'idle' }
  | { phase: 'requesting' }
  | {
      phase: 'polling';
      deviceCode: string;
      userCode: string;
      verificationUri: string;
      expiresAt: number; // Date.now() ms
      intervalMs: number;
    }
  | { phase: 'fetching_user'; token: string }
  | { phase: 'error'; message: string };

interface SignInCardProps {
  currentUser: AuthUser | null;
  onSignIn: (user: AuthUser) => void;
  onSignOut: () => void;
}

function copyToClipboard(text: string) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => undefined);
  }
}

export default function SignInCard({ currentUser, onSignIn, onSignOut }: SignInCardProps) {
  const [state, setState] = useState<SignInPhase>({ phase: 'idle' });
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Clear timers on unmount or phase change
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  // Polling loop — runs while phase === 'polling'
  const scheduleNextPoll = useCallback(
    function scheduleNextPoll(deviceCode: string, intervalMs: number, expiresAt: number, verificationUri: string, userCode: string) {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);

      pollTimerRef.current = setTimeout(async () => {
        if (Date.now() > expiresAt) {
          setState({ phase: 'error', message: 'The authorization code expired. Please try again.' });
          return;
        }

        try {
          const result = await pollForToken(GITHUB_CLIENT_ID, deviceCode);

          if (result.status === 'success') {
            setState({ phase: 'fetching_user', token: result.access_token });
            if (countdownRef.current) clearInterval(countdownRef.current);
            try {
              const ghUser = await fetchGitHubUser(result.access_token);
              const user: AuthUser = {
                provider: 'github',
                userId: String(ghUser.id),
                username: ghUser.login,
                displayName: ghUser.name ?? ghUser.login,
                avatarUrl: ghUser.avatar_url,
                token: result.access_token,
                signedInAt: new Date().toISOString(),
              };
              saveAuthUser(user);
              onSignIn(user);
              setState({ phase: 'idle' });
            } catch (err) {
              setState({ phase: 'error', message: `Could not load GitHub profile: ${err instanceof Error ? err.message : String(err)}` });
            }
            return;
          }

          if (result.status === 'access_denied') {
            setState({ phase: 'error', message: 'Authorization denied. You can try again anytime.' });
            return;
          }

          if (result.status === 'expired_token') {
            setState({ phase: 'error', message: 'The authorization code expired. Please try again.' });
            return;
          }

          if (result.status === 'error') {
            setState({ phase: 'error', message: result.message });
            return;
          }

          // authorization_pending or slow_down — keep polling
          const nextInterval = result.status === 'slow_down'
            ? intervalMs + result.addSeconds * 1000
            : intervalMs;
          scheduleNextPoll(deviceCode, nextInterval, expiresAt, verificationUri, userCode);
        } catch (err) {
          setState({ phase: 'error', message: `Poll failed: ${err instanceof Error ? err.message : String(err)}` });
        }
      }, intervalMs);
    },
    [onSignIn]
  );

  const handleGitHubSignIn = useCallback(async () => {
    if (!GITHUB_CLIENT_ID) {
      setState({
        phase: 'error',
        message: 'NEXT_PUBLIC_GITHUB_CLIENT_ID is not set. Register a GitHub OAuth App and add the client ID to your build environment.',
      });
      return;
    }

    setState({ phase: 'requesting' });

    try {
      const deviceCodeRes = await requestDeviceCode(GITHUB_CLIENT_ID);
      const expiresAt = Date.now() + deviceCodeRes.expires_in * 1000;
      const intervalMs = deviceCodeRes.interval * 1000;

      setState({
        phase: 'polling',
        deviceCode: deviceCodeRes.device_code,
        userCode: deviceCodeRes.user_code,
        verificationUri: deviceCodeRes.verification_uri,
        expiresAt,
        intervalMs,
      });

      // Start countdown display
      if (countdownRef.current) clearInterval(countdownRef.current);
      setTimeLeft(deviceCodeRes.expires_in);
      countdownRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev === null || prev <= 1) {
            if (countdownRef.current) clearInterval(countdownRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      scheduleNextPoll(
        deviceCodeRes.device_code,
        intervalMs,
        expiresAt,
        deviceCodeRes.verification_uri,
        deviceCodeRes.user_code
      );
    } catch (err) {
      setState({
        phase: 'error',
        message: `Could not start GitHub sign-in: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }, [scheduleNextPoll]);

  const handleCancel = useCallback(() => {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    setState({ phase: 'idle' });
    setTimeLeft(null);
  }, []);

  const handleSignOut = useCallback(() => {
    clearAuthUser();
    onSignOut();
  }, [onSignOut]);

  const handleCopyCode = useCallback((code: string) => {
    copyToClipboard(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  // ── Signed-in state ───────────────────────────────────────────────────────
  if (currentUser) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5">
        <div className="flex items-center gap-3">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={`${currentUser.username} avatar`}
              className="w-10 h-10 rounded-full border border-gray-200 dark:border-gray-700"
              width={40}
              height={40}
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-500 text-sm font-bold">
              {currentUser.username.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
              {currentUser.displayName}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              @{currentUser.username} · GitHub
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          Signed in with <span className="font-medium">gist + read:user</span> scope. Budgets can
          sync to your GitHub Gists.
        </p>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 w-full text-sm border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          Sign out
        </button>
      </div>
    );
  }

  // ── Requesting device code ────────────────────────────────────────────────
  if (state.phase === 'requesting') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 text-center">
        <div className="text-2xl mb-2 animate-pulse">🔐</div>
        <p className="text-sm text-gray-600 dark:text-gray-400">Connecting to GitHub…</p>
      </div>
    );
  }

  // ── Fetching user profile ─────────────────────────────────────────────────
  if (state.phase === 'fetching_user') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 text-center">
        <div className="text-2xl mb-2 animate-pulse">✅</div>
        <p className="text-sm text-gray-600 dark:text-gray-400">Loading your profile…</p>
      </div>
    );
  }

  // ── Polling — user enters code on GitHub ──────────────────────────────────
  if (state.phase === 'polling') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5">
        <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-1">
          🔐 Authorize DynamicBudget
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Two steps — takes about 30 seconds.
        </p>

        <ol className="space-y-4 text-sm">
          <li className="flex gap-3">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-bold">1</span>
            <div>
              <p className="text-gray-700 dark:text-gray-300 font-medium">Go to GitHub</p>
              <a
                href={state.verificationUri}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 dark:text-blue-400 underline"
              >
                {state.verificationUri}
              </a>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-bold">2</span>
            <div className="flex-1">
              <p className="text-gray-700 dark:text-gray-300 font-medium mb-1.5">Enter this code</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-center font-mono text-xl font-bold tracking-widest bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg py-2 px-4 text-gray-900 dark:text-gray-100 select-all">
                  {state.userCode}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyCode(state.userCode)}
                  className="shrink-0 text-xs px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  aria-label="Copy code to clipboard"
                >
                  {copied ? '✓' : 'Copy'}
                </button>
              </div>
            </div>
          </li>
        </ol>

        <div className="mt-4 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span className="animate-spin text-base" aria-hidden="true">⏳</span>
          <span>Waiting for authorization…</span>
          {timeLeft !== null && timeLeft > 0 && (
            <span className="ml-auto tabular-nums">{timeLeft}s left</span>
          )}
        </div>

        <button
          type="button"
          onClick={handleCancel}
          className="mt-3 w-full text-xs text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors py-1"
        >
          Cancel
        </button>
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (state.phase === 'error') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5">
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 rounded-lg mb-4">
          <p className="text-xs font-medium text-red-700 dark:text-red-400 mb-1">Sign-in failed</p>
          <p className="text-xs text-red-600 dark:text-red-400">{state.message}</p>
        </div>
        {!GITHUB_CLIENT_ID && (
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-3 p-2 bg-gray-50 dark:bg-gray-700/50 rounded">
            <p className="font-medium mb-1">Setup required:</p>
            <ol className="list-decimal list-inside space-y-0.5">
              <li>Register an OAuth App at github.com/settings/developers</li>
              <li>Enable &quot;Device flow&quot; on the app settings</li>
              <li>Set <code>NEXT_PUBLIC_GITHUB_CLIENT_ID</code> in your build env</li>
            </ol>
          </div>
        )}
        <button
          type="button"
          onClick={() => setState({ phase: 'idle' })}
          className="w-full text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg transition-colors"
        >
          Try again
        </button>
      </div>
    );
  }

  // ── Idle — sign-in options ────────────────────────────────────────────────
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5">
      <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-1">
        🔐 Sign In
      </h3>
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
        Link your budget to a GitHub account for cross-device sync via GitHub Gists.
      </p>

      {/* GitHub Device Flow */}
      <button
        type="button"
        onClick={handleGitHubSignIn}
        className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-gray-200 dark:border-gray-700 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors mb-2"
      >
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
        </svg>
        Sign in with GitHub
      </button>

      {/* Google — requires backend */}
      <button
        type="button"
        disabled
        title="Google sign-in requires a backend service — coming in a future release"
        className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-gray-100 dark:border-gray-800 rounded-lg text-sm text-gray-400 dark:text-gray-600 cursor-not-allowed mb-4"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        Sign in with Google
        <span className="ml-auto text-xs text-gray-400 dark:text-gray-600">coming soon</span>
      </button>

      <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
        No account? The app works fully offline without signing in.
      </p>
    </div>
  );
}
