'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useGroupTasks, useTaskProgress } from '@/lib/hooks/useTask';
import { useGroup } from '@/lib/hooks/useGroup';
import { getAdminGroup } from '@/lib/utils/roleUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProgressBar } from '@/components/common/ProgressBar';
import { Plus, Users } from 'lucide-react';
import type { Task } from '@/lib/types';

function TaskCardWithProgress({ task, onClick }: { task: Task; onClick: () => void }) {
  const { progress } = useTaskProgress(task.id);

  const statusLabel: Record<string, string> = {
    active: '진행중',
    completed: '작업완료',
    under_review: '검수중',
    approved: '승인완료',
  };

  const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    active: 'default',
    completed: 'secondary',
    under_review: 'outline',
    approved: 'default',
  };

  return (
    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={onClick}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{task.name}</CardTitle>
          <Badge variant={statusVariant[task.status]}>
            {statusLabel[task.status]}
          </Badge>
        </div>
        {task.description && (
          <p className="text-sm text-muted-foreground">{task.description}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {progress && (
          <>
            <ProgressBar
              current={progress.completedRows + progress.passedRows}
              total={progress.totalRows}
              label="작업 진행률"
            />
            <ProgressBar
              current={progress.confirmedRows}
              total={progress.completedRows}
              label="검수 진행률"
            />
          </>
        )}
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span>총 {task.totalRows}행</span>
          <span>파일: {task.csvFileName}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboardPage() {
  const { user, groups } = useAuth();
  const { createGroup, loading: groupLoading } = useGroup();
  const router = useRouter();
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  const adminGroup = user ? getAdminGroup(groups, user.uid) : null;
  const { tasks, loading: tasksLoading } = useGroupTasks(adminGroup?.id ?? null);

  if (tasksLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    const groupId = await createGroup(newGroupName.trim());
    if (groupId) {
      setShowCreateGroup(false);
      setNewGroupName('');
    }
  };

  if (!adminGroup) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">관리자 대시보드</h1>
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-muted-foreground">관리자로 등록된 그룹이 없습니다.</p>
            <p className="text-sm text-muted-foreground mb-4">새 그룹을 생성하여 시작하세요.</p>
            {showCreateGroup ? (
              <div className="max-w-sm mx-auto space-y-3">
                <div className="space-y-2 text-left">
                  <Label htmlFor="groupName">그룹 이름</Label>
                  <Input
                    id="groupName"
                    placeholder="예: NLP 라벨링 팀"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreateGroup()}
                  />
                </div>
                <div className="flex gap-2 justify-center">
                  <Button variant="outline" onClick={() => setShowCreateGroup(false)}>
                    취소
                  </Button>
                  <Button onClick={handleCreateGroup} disabled={groupLoading || !newGroupName.trim()}>
                    {groupLoading ? '생성 중...' : '생성'}
                  </Button>
                </div>
              </div>
            ) : (
              <Button onClick={() => setShowCreateGroup(true)}>
                <Plus className="h-4 w-4 mr-2" />
                새 그룹 생성
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">관리자 대시보드</h1>
          <p className="text-muted-foreground">{adminGroup.name}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push(`/admin/groups/${adminGroup.id}`)}>
            <Users className="h-4 w-4 mr-2" />
            그룹 관리
          </Button>
          <Button onClick={() => router.push('/admin/tasks/create')}>
            <Plus className="h-4 w-4 mr-2" />
            Task 생성
          </Button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">아직 생성된 Task가 없습니다.</p>
            <Button onClick={() => router.push('/admin/tasks/create')}>
              <Plus className="h-4 w-4 mr-2" />
              첫 번째 Task 생성하기
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {tasks.map((task) => (
            <TaskCardWithProgress
              key={task.id}
              task={task}
              onClick={() => router.push(`/admin/tasks/${task.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
