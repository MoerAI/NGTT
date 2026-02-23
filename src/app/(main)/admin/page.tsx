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
    active: 'In Progress',
    completed: 'Completed',
    under_review: 'Under Review',
    approved: 'Approved',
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
              label="Work Progress"
            />
            <ProgressBar
              current={progress.confirmedRows}
              total={progress.completedRows}
              label="Review Progress"
            />
          </>
        )}
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span>{task.totalRows} total rows</span>
          <span>File: {task.csvFileName}</span>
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
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-muted-foreground">No admin group found.</p>
            <p className="text-sm text-muted-foreground mb-4">Create a new group to get started.</p>
            {showCreateGroup ? (
              <div className="max-w-sm mx-auto space-y-3">
                <div className="space-y-2 text-left">
                  <Label htmlFor="groupName">Group Name</Label>
                  <Input
                    id="groupName"
                    placeholder="e.g. NLP Labeling Team"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreateGroup()}
                  />
                </div>
                <div className="flex gap-2 justify-center">
                  <Button variant="outline" onClick={() => setShowCreateGroup(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateGroup} disabled={groupLoading || !newGroupName.trim()}>
                    {groupLoading ? 'Creating...' : 'Create'}
                  </Button>
                </div>
              </div>
            ) : (
              <Button onClick={() => setShowCreateGroup(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create New Group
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
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">{adminGroup.name}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push(`/admin/groups/${adminGroup.id}`)}>
            <Users className="h-4 w-4 mr-2" />
            Manage Group
          </Button>
          <Button onClick={() => router.push('/admin/tasks/create')}>
            <Plus className="h-4 w-4 mr-2" />
            Create Task
          </Button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">No tasks created yet.</p>
            <Button onClick={() => router.push('/admin/tasks/create')}>
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Task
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
