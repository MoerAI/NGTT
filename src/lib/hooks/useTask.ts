'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  createTask,
  updateTaskStatus,
  createTaskRows,
  subscribeToGroupTasks,
  subscribeToUserTasks,
  subscribeToTask,
  subscribeToTaskRows,
} from '@/lib/firebase/firestore';
import type { Task, TaskProgress } from '@/lib/types';

export function useGroupTasks(groupId: string | null) {
  const [tasksState, setTasksState] = useState<{ groupId: string; tasks: Task[] } | null>(null);

  useEffect(() => {
    if (!groupId) {
      return;
    }

    const unsubscribe = subscribeToGroupTasks(groupId, (updatedTasks) => {
      setTasksState({ groupId, tasks: updatedTasks });
    });

    return () => unsubscribe();
  }, [groupId]);

  return {
    tasks: groupId && tasksState?.groupId === groupId ? tasksState.tasks : [],
    loading: Boolean(groupId) && tasksState?.groupId !== groupId,
  };
}

export function useUserTasks(uid: string | null) {
  const [tasksState, setTasksState] = useState<{ uid: string; tasks: Task[] } | null>(null);

  useEffect(() => {
    if (!uid) {
      return;
    }

    const unsubscribe = subscribeToUserTasks(uid, (updatedTasks) => {
      setTasksState({ uid, tasks: updatedTasks });
    });

    return () => unsubscribe();
  }, [uid]);

  return {
    tasks: uid && tasksState?.uid === uid ? tasksState.tasks : [],
    loading: Boolean(uid) && tasksState?.uid !== uid,
  };
}

export function useTaskDetail(taskId: string | null) {
  const [taskState, setTaskState] = useState<{ taskId: string; task: Task | null } | null>(null);

  useEffect(() => {
    if (!taskId) {
      return;
    }

    const unsubscribe = subscribeToTask(taskId, (updatedTask) => {
      setTaskState({ taskId, task: updatedTask });
    });

    return () => unsubscribe();
  }, [taskId]);

  return {
    task: taskId && taskState?.taskId === taskId ? taskState.task : null,
    loading: Boolean(taskId) && taskState?.taskId !== taskId,
  };
}

export function useTaskProgress(taskId: string | null) {
  const [progressState, setProgressState] = useState<{ taskId: string; progress: TaskProgress } | null>(null);

  useEffect(() => {
    if (!taskId) {
      return;
    }

    const unsubscribe = subscribeToTaskRows(taskId, (rows) => {
      const p: TaskProgress = {
        totalRows: rows.length,
        completedRows: 0,
        passedRows: 0,
        pendingRows: 0,
        confirmedRows: 0,
        rejectedRows: 0,
        pendingReviewRows: 0,
      };

      for (const row of rows) {
        switch (row.workerStatus) {
          case 'completed':
            p.completedRows++;
            break;
          case 'passed':
            p.passedRows++;
            break;
          case 'pending':
            p.pendingRows++;
            break;
        }

        switch (row.reviewStatus) {
          case 'confirmed':
            p.confirmedRows++;
            break;
          case 'rejected':
            p.rejectedRows++;
            break;
          case 'pending':
            if (row.workerStatus === 'completed') {
              p.pendingReviewRows++;
            }
            break;
        }
      }

      setProgressState({ taskId, progress: p });
    });

    return () => unsubscribe();
  }, [taskId]);

  return {
    progress: taskId && progressState?.taskId === taskId ? progressState.progress : null,
    loading: Boolean(taskId) && progressState?.taskId !== taskId,
  };
}

export function useTask() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildProgressFromRows = useCallback((rows: { workerStatus: string; reviewStatus: string }[]): TaskProgress => {
    const progress: TaskProgress = {
      totalRows: rows.length,
      completedRows: 0,
      passedRows: 0,
      pendingRows: 0,
      confirmedRows: 0,
      rejectedRows: 0,
      pendingReviewRows: 0,
    };

    for (const row of rows) {
      switch (row.workerStatus) {
        case 'completed':
          progress.completedRows++;
          break;
        case 'passed':
          progress.passedRows++;
          break;
        case 'pending':
          progress.pendingRows++;
          break;
      }

      switch (row.reviewStatus) {
        case 'confirmed':
          progress.confirmedRows++;
          break;
        case 'rejected':
          progress.rejectedRows++;
          break;
        case 'pending':
          if (row.workerStatus === 'completed') {
            progress.pendingReviewRows++;
          }
          break;
      }
    }

    return progress;
  }, []);

  const handleCreateTask = useCallback(async (
    taskData: Omit<Task, 'id' | 'createdAt'>,
    csvRows: { readData: Record<string, string>; writeData: Record<string, string> }[]
  ): Promise<string | null> => {
    setLoading(true);
    setError(null);
    try {
      const taskId = await createTask(taskData);

      const rowsWithIndex = csvRows.map((row, index) => ({
        index,
        readData: row.readData,
        writeData: row.writeData,
      }));

      await createTaskRows(taskId, rowsWithIndex);
      return taskId;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const handleGetGroupTasks = useCallback((groupId: string): Promise<Task[]> => {
    return new Promise((resolve) => {
      let unsubscribe = () => {};
      unsubscribe = subscribeToGroupTasks(groupId, (updatedTasks) => {
        resolve(updatedTasks);
        unsubscribe();
      });
    });
  }, []);

  const handleGetUserTasks = useCallback((uid: string): Promise<Task[]> => {
    return new Promise((resolve) => {
      let unsubscribe = () => {};
      unsubscribe = subscribeToUserTasks(uid, (updatedTasks) => {
        resolve(updatedTasks);
        unsubscribe();
      });
    });
  }, []);

  const handleGetTaskProgress = useCallback((taskId: string): Promise<TaskProgress> => {
    return new Promise((resolve) => {
      let unsubscribe = () => {};
      unsubscribe = subscribeToTaskRows(taskId, (rows) => {
        resolve(buildProgressFromRows(rows));
        unsubscribe();
      });
    });
  }, [buildProgressFromRows]);

  return {
    loading,
    error,
    createTask: handleCreateTask,
    getGroupTasks: handleGetGroupTasks,
    getUserTasks: handleGetUserTasks,
    getTaskProgress: handleGetTaskProgress,
    updateTaskStatus,
  };
}
