'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { getDefaultLandingPath } from '@/lib/utils/roleUtils';

export default function DashboardPage() {
  const { roleInfo, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (roleInfo.allRoles.length > 0) {
        router.replace(getDefaultLandingPath(roleInfo.allRoles));
      }
    }
  }, [roleInfo, loading, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (roleInfo.allRoles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <h2 className="text-xl font-semibold mb-2">You are not in any group</h2>
        <p className="text-muted-foreground">
          Ask an admin for a group invitation, or create a new group
        </p>
      </div>
    );
  }

  return null;
}
