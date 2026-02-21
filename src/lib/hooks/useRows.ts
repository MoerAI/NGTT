'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  getTaskRows,
  updateRowWriteData,
  updateRowReviewStatus,
  passRow,
  subscribeToTaskRows,
} from '@/lib/firebase/firestore';
import type { TaskRow } from '@/lib/types';

export function useRows(taskId: string, realtime = false) {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!taskId) return;

    if (realtime) {
      setLoading(true);
      const unsubscribe = subscribeToTaskRows(taskId, (updatedRows) => {
        setRows(updatedRows);
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      const loadRows = async () => {
        setLoading(true);
        try {
          const fetchedRows = await getTaskRows(taskId);
          setRows(fetchedRows);
        } catch (err) {
          setError(err instanceof Error ? err.message : '데이터를 불러오는데 실패했습니다.');
        } finally {
          setLoading(false);
        }
      };
      loadRows();
    }
  }, [taskId, realtime]);

  const handleSaveRow = useCallback(async (
    rowId: string,
    writeData: Record<string, string>
  ): Promise<boolean> => {
    try {
      await updateRowWriteData(taskId, rowId, writeData, 'completed');
      if (!realtime) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === rowId ? { ...r, writeData, workerStatus: 'completed' as const } : r
          )
        );
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장에 실패했습니다.');
      return false;
    }
  }, [taskId, realtime]);

  const handlePassRow = useCallback(async (rowId: string): Promise<boolean> => {
    try {
      await passRow(taskId, rowId);
      if (!realtime) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === rowId ? { ...r, workerStatus: 'passed' as const } : r
          )
        );
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PASS 처리에 실패했습니다.');
      return false;
    }
  }, [taskId, realtime]);

  const handleReviewRow = useCallback(async (
    rowId: string,
    status: 'confirmed' | 'rejected',
    comment?: string
  ): Promise<boolean> => {
    try {
      await updateRowReviewStatus(taskId, rowId, status, comment);
      if (!realtime) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === rowId
              ? {
                  ...r,
                  reviewStatus: status,
                  reviewComment: comment || r.reviewComment,
                  workerStatus: status === 'rejected' ? 'pending' as const : r.workerStatus,
                }
              : r
          )
        );
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '검수 처리에 실패했습니다.');
      return false;
    }
  }, [taskId, realtime]);

  const refreshRows = useCallback(async () => {
    if (!taskId) return;
    try {
      const fetchedRows = await getTaskRows(taskId);
      setRows(fetchedRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : '데이터를 불러오는데 실패했습니다.');
    }
  }, [taskId]);

  return {
    rows,
    loading,
    error,
    saveRow: handleSaveRow,
    passRow: handlePassRow,
    reviewRow: handleReviewRow,
    refreshRows,
  };
}
