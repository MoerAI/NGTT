'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useTask } from '@/lib/hooks/useTask';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProgressBar } from '@/components/common/ProgressBar';
import type { Task, TaskProgress } from '@/lib/types';

export default function WorkerDashboardPage() {
  const { user } = useAuth();
  const { getUserTasks, getTaskProgress } = useTask();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [progresses, setProgresses] = useState<Record<string, TaskProgress>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const loadTasks = async () => {
      const workerTasks = await getUserTasks(user.uid, 'worker');
      setTasks(workerTasks);

      const progressMap: Record<string, TaskProgress> = {};
      await Promise.all(
        workerTasks.map(async (task) => {
          const progress = await getTaskProgress(task.id);
          if (progress) progressMap[task.id] = progress;
        })
      );
      setProgresses(progressMap);
      setLoading(false);
    };

    loadTasks();
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">내 작업 목록</h1>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">배정된 Task가 없습니다.</p>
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
                onClick={() => router.push(`/worker/tasks/${task.id}`)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">{task.name}</CardTitle>
                  {task.description && (
                    <p className="text-sm text-muted-foreground">{task.description}</p>
                  )}
                </CardHeader>
                <CardContent>
                  {progress && (
                    <ProgressBar
                      current={progress.completedRows + progress.passedRows}
                      total={progress.totalRows}
                      label="내 작업 진행률"
                    />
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
