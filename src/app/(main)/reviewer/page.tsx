'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useTaskProgress } from '@/lib/hooks/useTask';
import { subscribeToGroupTasks } from '@/lib/firebase/firestore';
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
      <CardContent className="space-y-3">
        {progress && (
          <>
            <ProgressBar
              current={progress.completedRows + progress.passedRows}
              total={progress.totalRows}
              label="Worker Progress"
            />
            <ProgressBar
              current={progress.confirmedRows}
              total={progress.completedRows}
              label="Review Progress"
            />
            <div className="flex gap-4 text-xs text-muted-foreground">
              <span>Done: {progress.completedRows}</span>
              <span>PASS: {progress.passedRows}</span>
              <span>Completed: {progress.confirmedRows}</span>
              <span>Unfinished: {progress.rejectedRows}</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function ReviewerDashboardPage() {
  const { user, groups } = useAuth();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || groups.length === 0) { setLoading(false); return; }

    const reviewerGroupIds = groups
      .filter((g) => g.members.some((m) => m.uid === user.uid && m.roles.includes('reviewer')))
      .map((g) => g.id);

    if (reviewerGroupIds.length === 0) { setTasks([]); setLoading(false); return; }

    const unsubscribes: (() => void)[] = [];
    const groupTasksMap: Record<string, Task[]> = {};

    for (const groupId of reviewerGroupIds) {
      const unsub = subscribeToGroupTasks(groupId, (updatedTasks) => {
        groupTasksMap[groupId] = updatedTasks;
        const allTasks: Task[] = [];
        const seen = new Set<string>();
        for (const gTasks of Object.values(groupTasksMap)) {
          for (const task of gTasks) {
            if (!seen.has(task.id)) {
              seen.add(task.id);
              allTasks.push(task);
            }
          }
        }
        setTasks(allTasks);
        setLoading(false);
      });
      unsubscribes.push(unsub);
    }

    return () => { unsubscribes.forEach((u) => u()); };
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
      <h1 className="text-2xl font-bold">Review List</h1>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No tasks to review.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {tasks.map((task) => (
            <TaskCardWithProgress
              key={task.id}
              task={task}
              onClick={() => router.push(`/reviewer/tasks/${task.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
