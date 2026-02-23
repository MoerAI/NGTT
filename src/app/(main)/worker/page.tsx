'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useUserTasks, useTaskProgress } from '@/lib/hooks/useTask';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/common/ProgressBar';
import type { Task } from '@/lib/types';

function TaskCardWithProgress({ task, onClick }: { task: Task; onClick: () => void }) {
  const { progress } = useTaskProgress(task.id);
  return (
    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={onClick}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <CardTitle className="text-lg">{task.name}</CardTitle>
          {task.isRejectionTask && (
            <Badge variant="destructive" className="text-xs">Rejections</Badge>
          )}
        </div>
        {task.description && (
          <p className="text-sm text-muted-foreground">{task.description}</p>
        )}
      </CardHeader>
      <CardContent>
        {progress && (
          <ProgressBar
            current={progress.completedRows + progress.passedRows}
            total={progress.totalRows}
            label="My Work Progress"
          />
        )}
      </CardContent>
    </Card>
  );
}

export default function WorkerDashboardPage() {
  const { user } = useAuth();
  const { tasks, loading: tasksLoading } = useUserTasks(user?.uid ?? null);
  const router = useRouter();

  if (tasksLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Tasks</h1>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No assigned tasks.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {tasks.map((task) => (
            <TaskCardWithProgress
              key={task.id}
              task={task}
              onClick={() => router.push(`/worker/tasks/${task.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
