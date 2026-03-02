'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  updateRowWriteData,
  updateRowReviewStatus,
  passRow,
  subscribeToTaskRows,
  saveRejectionTaskRow,
  reviewRejectionTaskRow,
} from '@/lib/firebase/firestore';
import type { TaskRow, ColumnReviewEntry } from '@/lib/types';

export function useRows(taskId: string, _legacyRealtime?: boolean) {
  void _legacyRealtime;
  const [rowsState, setRowsState] = useState<{ taskId: string; rows: TaskRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!taskId) {
      return;
    }

    const unsubscribe = subscribeToTaskRows(taskId, (updatedRows) => {
      setRowsState({ taskId, rows: updatedRows });
    });

    return () => unsubscribe();
  }, [taskId]);

  const visibleRows = taskId && rowsState?.taskId === taskId ? rowsState.rows : [];
  const visibleLoading = Boolean(taskId) && rowsState?.taskId !== taskId;

   const handleSaveRow = useCallback(async (
     rowId: string,
     writeData: Record<string, string>
   ): Promise<boolean> => {
     try {
       await updateRowWriteData(taskId, rowId, writeData, 'completed');
       return true;
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to save.');
       return false;
     }
   }, [taskId]);

  const handlePassRow = useCallback(async (rowId: string): Promise<boolean> => {
    try {
      await passRow(taskId, rowId);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process PASS.');
      return false;
    }
  }, [taskId]);

   const handleReviewRow = useCallback(async (
     rowId: string,
     status: 'confirmed' | 'rejected',
     comment?: string,
     columnReviewData?: Record<string, ColumnReviewEntry>
   ): Promise<boolean> => {
     try {
       await updateRowReviewStatus(taskId, rowId, status, comment, columnReviewData);
       return true;
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to process review.');
       return false;
     }
   }, [taskId]);

  const handleSaveRejectionRow = useCallback(async (
    rowId: string,
    writeData: Record<string, string>,
    originalTaskId: string,
    sourceRowId: string
  ): Promise<boolean> => {
    try {
      await saveRejectionTaskRow(taskId, rowId, writeData, originalTaskId, sourceRowId);
      return true;
   } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to save.');
       return false;
     }
   }, [taskId]);

   const handleReviewRejectionRow = useCallback(async (
    rowId: string,
    status: 'confirmed' | 'rejected',
    originalTaskId: string,
    sourceRowId: string,
    comment?: string,
    columnReviewData?: Record<string, ColumnReviewEntry>
  ): Promise<boolean> => {
    try {
      await reviewRejectionTaskRow(taskId, rowId, status, originalTaskId, sourceRowId, comment, columnReviewData);
      return true;
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to process review.');
       return false;
     }
   }, [taskId]);

   return {
    rows: visibleRows,
    loading: visibleLoading,
    error,
    saveRow: handleSaveRow,
    passRow: handlePassRow,
    reviewRow: handleReviewRow,
    saveRejectionRow: handleSaveRejectionRow,
    reviewRejectionRow: handleReviewRejectionRow,
  };
}
