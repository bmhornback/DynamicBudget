'use client';

import React from 'react';
import type { AuthUser } from '@/types/budget';
import { clearAuthUser } from '@/lib/storage';

interface UserMenuProps {
  user: AuthUser | null;
  onSignOut: () => void;
  onShowSignIn: () => void;
}

export default function UserMenu({ user, onSignOut, onShowSignIn }: UserMenuProps) {
  const handleSignOut = () => {
    clearAuthUser();
    onSignOut();
  };

  if (!user) {
    return (
      <button
        type="button"
        onClick={onShowSignIn}
        className="text-xs text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors px-2 py-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
        aria-label="Sign in"
      >
        Sign in
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {user.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt={`${user.username} avatar`}
          className="w-7 h-7 rounded-full border border-gray-200 dark:border-gray-700"
          width={28}
          height={28}
        />
      ) : (
        <span className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-bold">
          {user.username.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="text-xs text-gray-700 dark:text-gray-300 hidden sm:block max-w-24 truncate">
        @{user.username}
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors px-1"
        aria-label="Sign out"
        title="Sign out"
      >
        ✕
      </button>
    </div>
  );
}
