'use client';

import { useState, useCallback } from 'react';
import {
  createGroup,
  addMemberToGroup,
  removeMemberFromGroup,
  updateMemberRoles,
  findUserByEmail,
} from '@/lib/firebase/firestore';
import { useAuth } from './useAuth';
import type { GroupMember, Role } from '@/lib/types';

export function useGroup() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGroup = useCallback(async (name: string): Promise<string | null> => {
    if (!user || !profile) return null;
    setLoading(true);
    setError(null);
    try {
      const groupId = await createGroup(name, user.uid, profile.email, profile.displayName);
      return groupId;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group.');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  const handleInviteMember = useCallback(async (
    groupId: string,
    email: string,
    roles: Role[]
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      const foundUser = await findUserByEmail(email);
      if (!foundUser) {
        setError('User with this email not found.');
        return false;
      }

      const member: GroupMember = {
        uid: foundUser.uid,
        email: foundUser.email,
        displayName: foundUser.displayName,
        roles,
      };

      await addMemberToGroup(groupId, member);
      return true;
    } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to invite member.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRemoveMember = useCallback(async (
    groupId: string,
    memberUid: string
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await removeMemberFromGroup(groupId, memberUid);
      return true;
    } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to remove member.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const handleUpdateRoles = useCallback(async (
    groupId: string,
    memberUid: string,
    roles: Role[]
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await updateMemberRoles(groupId, memberUid, roles);
      return true;
    } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to update roles.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    createGroup: handleCreateGroup,
    inviteMember: handleInviteMember,
    removeMember: handleRemoveMember,
    updateRoles: handleUpdateRoles,
  };
}
