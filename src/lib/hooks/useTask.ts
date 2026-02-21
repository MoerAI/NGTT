'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  createTask,
  getTask,
  getGroupTasks,
  getUserTasks,
  updateTaskStatus,
  createTaskRows,
  getTaskProgress,
} from '@/lib/firebase/firestore';
import type { Task, ColumnConfig, TaskProgress } from '@/lib/types';

export function useTask() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setError(err instanceof Error ? err.message : 'Task 생성에 실패했습니다.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const handleGetGroupTasks = useCallback(async (groupId: string): Promise<Task[]> => {
    try {
      return await getGroupTasks(groupId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Task 목록을 불러오는데 실패했습니다.');
      return [];
    }
  }, []);

  const handleGetUserTasks = useCallback(async (
    uid: string,
    role: 'worker' | 'reviewer'
  ): Promise<Task[]> => {
    try {
      return await getUserTasks(uid, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Task 목록을 불러오는데 실패했습니다.');
      return [];
    }
  }, []);

  const handleGetTaskProgress = useCallback(async (taskId: string): Promise<TaskProgress | null> => {
    try {
      return await getTaskProgress(taskId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '진행률을 불러오는데 실패했습니다.');
      return null;
    }
  }, []);

  return {
    loading,
    error,
    createTask: handleCreateTask,
    getTask,
    getGroupTasks: handleGetGroupTasks,
    getUserTasks: handleGetUserTasks,
    getTaskProgress: handleGetTaskProgress,
    updateTaskStatus,
  };
}
