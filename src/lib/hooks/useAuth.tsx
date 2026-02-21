'use client';

import { useState, useEffect, useContext, createContext, useCallback } from 'react';
import { onAuthStateChanged, getRedirectResult, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { getUserProfile, ensureUserProfile } from '@/lib/firebase/auth';
import { getUserGroups } from '@/lib/firebase/firestore';
import { getUserRoleInfo } from '@/lib/utils/roleUtils';
import type { UserProfile, UserRoleInfo, Group } from '@/lib/types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  groups: Group[];
  roleInfo: UserRoleInfo;
  loading: boolean;
  refreshUserData: () => Promise<void>;
}

const defaultRoleInfo: UserRoleInfo = { groups: [], allRoles: [] };

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  groups: [],
  roleInfo: defaultRoleInfo,
  loading: true,
  refreshUserData: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [roleInfo, setRoleInfo] = useState<UserRoleInfo>(defaultRoleInfo);
  const [loading, setLoading] = useState(true);

  const loadUserData = useCallback(async (currentUser: User) => {
    const [userProfile, userGroups] = await Promise.all([
      getUserProfile(currentUser.uid),
      getUserGroups(currentUser.uid),
    ]);
    setProfile(userProfile);
    setGroups(userGroups);
    setRoleInfo(getUserRoleInfo(userGroups, currentUser.uid));
  }, []);

  const refreshUserData = useCallback(async () => {
    if (user) {
      await loadUserData(user);
    }
  }, [user, loadUserData]);

  useEffect(() => {
    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          await ensureUserProfile(result.user);
        }
      })
      .catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          await loadUserData(currentUser);
        } catch (err) {
          console.warn('Failed to load user data:', err);
        }
      } else {
        setProfile(null);
        setGroups([]);
        setRoleInfo(defaultRoleInfo);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [loadUserData]);

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      groups,
      roleInfo,
      loading,
      refreshUserData,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
