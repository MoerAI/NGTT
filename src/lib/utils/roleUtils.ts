import type { Group, Role, UserRoleInfo } from '@/lib/types';

/**
 * Extract role information from all groups for a user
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
 * Determine default landing page (priority: admin > reviewer > worker)
 */
export function getDefaultLandingPath(roles: Role[]): string {
  if (roles.includes('admin')) return '/admin';
  if (roles.includes('reviewer')) return '/reviewer';
  if (roles.includes('worker')) return '/worker';
  return '/';  // No roles
}

/**
 * Check if user has a specific role
 */
export function hasRole(groups: Group[], uid: string, role: Role): boolean {
  return groups.some((g) =>
    g.members.some((m) => m.uid === uid && m.roles.includes(role))
  );
}

/**
 * Get user's roles in a specific group
 */
export function getUserRolesInGroup(group: Group, uid: string): Role[] {
  const member = group.members.find((m) => m.uid === uid);
  return member?.roles || [];
}

/**
 * Get the group where user is admin (only one admin group allowed)
 */
export function getAdminGroup(groups: Group[], uid: string): Group | null {
  return groups.find((g) =>
    g.members.some((m) => m.uid === uid && m.roles.includes('admin'))
  ) || null;
}
