'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useTask } from '@/lib/hooks/useTask';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProgressBar } from '@/components/common/ProgressBar';
import type { Task, TaskProgress } from '@/lib/types';

export default function ReviewerDashboardPage() {
  const { user, groups } = useAuth();
  const { getGroupTasks, getTaskProgress } = useTask();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [progresses, setProgresses] = useState<Record<string, TaskProgress>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || groups.length === 0) return;

    const loadTasks = async () => {
      const reviewerGroupIds = groups
        .filter((g) => g.members.some((m) => m.uid === user.uid && m.roles.includes('reviewer')))
        .map((g) => g.id);

      const allTasks: Task[] = [];
      const seen = new Set<string>();

      await Promise.all(
        reviewerGroupIds.map(async (groupId) => {
          const groupTasks = await getGroupTasks(groupId);
          for (const task of groupTasks) {
            if (!seen.has(task.id)) {
              seen.add(task.id);
              allTasks.push(task);
            }
          }
        })
      );

      setTasks(allTasks);

      const progressMap: Record<string, TaskProgress> = {};
      await Promise.all(
        allTasks.map(async (task) => {
          const progress = await getTaskProgress(task.id);
          if (progress) progressMap[task.id] = progress;
        })
      );
      setProgresses(progressMap);
      setLoading(false);
    };

    loadTasks();
  }, [user, groups]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">검수 목록</h1>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">검수할 Task가 없습니다.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {tasks.map((task) => {
            const progress = progresses[task.id];
            return (
              <Card
                key={task.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => router.push(`/reviewer/tasks/${task.id}`)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">{task.name}</CardTitle>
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
                        label="작업자 진행률"
                      />
                      <ProgressBar
                        current={progress.confirmedRows}
                        total={progress.completedRows}
                        label="검수 진행률"
                      />
                      <div className="flex gap-4 text-xs text-muted-foreground">
                        <span>완료: {progress.completedRows}</span>
                        <span>PASS: {progress.passedRows}</span>
                        <span>승인: {progress.confirmedRows}</span>
                        <span>반려: {progress.rejectedRows}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
