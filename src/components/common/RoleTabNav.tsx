'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { signOut } from '@/lib/firebase/auth';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LogOut, Shield, Eye, PenTool } from 'lucide-react';
import { toast } from 'sonner';

const ROLE_TABS = [
  { role: 'admin' as const, label: 'Admin', path: '/admin', icon: Shield },
  { role: 'reviewer' as const, label: 'Reviewer', path: '/reviewer', icon: Eye },
  { role: 'worker' as const, label: 'Worker', path: '/worker', icon: PenTool },
];

export function RoleTabNav() {
  const { user, profile, roleInfo } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push('/login');
    } catch {
      toast.error('Failed to sign out');
    }
  };

  const visibleTabs = ROLE_TABS.filter((tab) =>
    roleInfo.allRoles.includes(tab.role)
  );

  return (
    <header className="bg-card border-b sticky top-0 z-50">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex items-center justify-between h-14">
          <div className="flex items-center gap-6">
            <span
              className="font-bold text-lg cursor-pointer"
              onClick={() => router.push('/')}
            >
              NLP GT Tool
            </span>

            <nav className="flex items-center gap-1">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = pathname.startsWith(tab.path);
                return (
                  <button
                    key={tab.role}
                    onClick={() => router.push(tab.path)}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {profile?.displayName || user?.email}
            </span>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
