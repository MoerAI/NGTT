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
        <h2 className="text-xl font-semibold mb-2">그룹에 소속되지 않았습니다</h2>
        <p className="text-muted-foreground">
          관리자에게 그룹 초대를 요청하거나, 새 그룹을 생성하세요.
        </p>
      </div>
    );
  }

  return null;
}
