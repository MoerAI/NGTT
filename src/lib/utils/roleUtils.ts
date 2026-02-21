import type { Group, Role, UserRoleInfo } from '@/lib/types';

/**
 * 사용자의 모든 그룹에서 역할 정보를 추출
 */
export function getUserRoleInfo(groups: Group[], uid: string): UserRoleInfo {
  const roleGroups: UserRoleInfo['groups'] = [];
  const allRolesSet = new Set<Role>();

  for (const group of groups) {
    const member = group.members.find((m) => m.uid === uid);
    if (member) {
      roleGroups.push({
        groupId: group.id,
        groupName: group.name,
        roles: member.roles,
      });
      member.roles.forEach((role) => allRolesSet.add(role));
    }
  }

  return {
    groups: roleGroups,
    allRoles: Array.from(allRolesSet),
  };
}

/**
 * 기본 랜딩 페이지 결정 (우선순위: admin > reviewer > worker)
 */
export function getDefaultLandingPath(roles: Role[]): string {
  if (roles.includes('admin')) return '/admin';
  if (roles.includes('reviewer')) return '/reviewer';
  if (roles.includes('worker')) return '/worker';
  return '/';  // 역할이 없는 경우
}

/**
 * 사용자가 특정 역할을 가지고 있는지 확인
 */
export function hasRole(groups: Group[], uid: string, role: Role): boolean {
  return groups.some((g) =>
    g.members.some((m) => m.uid === uid && m.roles.includes(role))
  );
}

/**
 * 특정 그룹에서 사용자의 역할을 가져오기
 */
export function getUserRolesInGroup(group: Group, uid: string): Role[] {
  const member = group.members.find((m) => m.uid === uid);
  return member?.roles || [];
}

/**
 * 사용자가 admin인 그룹 가져오기 (admin은 1개만 가능)
 */
export function getAdminGroup(groups: Group[], uid: string): Group | null {
  return groups.find((g) =>
    g.members.some((m) => m.uid === uid && m.roles.includes('admin'))
  ) || null;
}
