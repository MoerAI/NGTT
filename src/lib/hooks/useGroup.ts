'use client';

import { useState, useCallback } from 'react';
import {
  createGroup,
  getGroup,
  addMemberToGroup,
  removeMemberFromGroup,
  updateMemberRoles,
  findUserByEmail,
} from '@/lib/firebase/firestore';
import { useAuth } from './useAuth';
import type { Group, GroupMember, Role } from '@/lib/types';

export function useGroup() {
  const { user, profile, refreshUserData } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGroup = useCallback(async (name: string): Promise<string | null> => {
    if (!user || !profile) return null;
    setLoading(true);
    setError(null);
    try {
      const groupId = await createGroup(name, user.uid, profile.email, profile.displayName);
      await refreshUserData();
      return groupId;
    } catch (err) {
      setError(err instanceof Error ? err.message : '그룹 생성에 실패했습니다.');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user, profile, refreshUserData]);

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
        setError('해당 이메일로 가입된 사용자를 찾을 수 없습니다.');
        return false;
      }

      const member: GroupMember = {
        uid: foundUser.uid,
        email: foundUser.email,
        displayName: foundUser.displayName,
        roles,
      };

      await addMemberToGroup(groupId, member);
      await refreshUserData();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '멤버 초대에 실패했습니다.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [refreshUserData]);

  const handleRemoveMember = useCallback(async (
    groupId: string,
    memberUid: string
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await removeMemberFromGroup(groupId, memberUid);
      await refreshUserData();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '멤버 제거에 실패했습니다.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [refreshUserData]);

  const handleUpdateRoles = useCallback(async (
    groupId: string,
    memberUid: string,
    roles: Role[]
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await updateMemberRoles(groupId, memberUid, roles);
      await refreshUserData();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '역할 변경에 실패했습니다.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [refreshUserData]);

  return {
    loading,
    error,
    createGroup: handleCreateGroup,
    inviteMember: handleInviteMember,
    removeMember: handleRemoveMember,
    updateRoles: handleUpdateRoles,
  };
}
