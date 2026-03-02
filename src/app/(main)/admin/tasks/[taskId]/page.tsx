'use client';

import { useState, useMemo, use } from 'react';
import { useRouter } from 'next/navigation';
import { deleteTask } from '@/lib/firebase/firestore';
import { useTaskDetail } from '@/lib/hooks/useTask';
import { useRows } from '@/lib/hooks/useRows';
import { generateCsv, downloadCsv } from '@/lib/utils/csvParser';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/common/ProgressBar';
import { Download, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { TaskProgress } from '@/lib/types';

export default function TaskDetailPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const router = useRouter();
  const { task } = useTaskDetail(taskId);
  const { rows } = useRows(taskId);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const progress: TaskProgress = useMemo(() => {
    const p: TaskProgress = { totalRows: rows.length, completedRows: 0, passedRows: 0, pendingRows: 0, confirmedRows: 0, rejectedRows: 0, pendingReviewRows: 0 };
    for (const row of rows) {
      switch (row.workerStatus) {
        case 'completed': p.completedRows++; break;
        case 'passed': p.passedRows++; break;
        case 'pending': p.pendingRows++; break;
      }
      switch (row.reviewStatus) {
        case 'confirmed': p.confirmedRows++; break;
        case 'rejected': p.rejectedRows++; break;
        case 'pending': if (row.workerStatus === 'completed') p.pendingReviewRows++; break;
      }
    }
    return p;
  }, [rows]);

  const handleExport = async () => {
    if (!task) return;

    try {
      const reviewedRows = rows.filter((r) => r.reviewStatus !== 'pending');

      if (reviewedRows.length === 0) {
        toast.error('No reviewed data available.');
        return;
      }

      // Include ALL columns (hidden + read + write)
      const allColumns = task.columns;
      const writeColumns = task.columns.filter((c) => c.mode === 'write');

      // Headers: all column names + per-write-column review status + rejection reason
      const headers = [
        ...allColumns.map((c) => c.name),
        ...writeColumns.flatMap((c) => [`${c.name}_Review`, `${c.name}_Reject Reason`]),
      ];

      const csvRows = reviewedRows.map((row) => {
        const rowData: Record<string, string> = {};

        // Populate all columns (hidden, read, write)
        for (const col of allColumns) {
          if (col.mode === 'write') {
            rowData[col.name] = row.writeData[col.name] || '';
          } else {
            // hidden and read columns are both stored in readData
            rowData[col.name] = row.readData[col.name] || '';
          }
        }

        // Per-column review results
        for (const col of writeColumns) {
          const colReview = row.columnReviewData?.[col.name];
          if (colReview) {
            rowData[`${col.name}_Review`] = colReview.status === 'confirmed' ? 'Completed' : 'Unfinished';
            rowData[`${col.name}_Reject Reason`] = colReview.comment || '';
          } else {
            // Backward compatibility: use row-level review status
            rowData[`${col.name}_Review`] = row.reviewStatus === 'confirmed' ? 'Completed' : 'Unfinished';
            rowData[`${col.name}_Reject Reason`] = row.reviewStatus === 'rejected' ? (row.reviewComment || '') : '';
          }
        }

        return rowData;
      });

      const csvContent = generateCsv(headers, csvRows);
      downloadCsv(`${task.name}_export.csv`, csvContent);
      toast.success(`Downloaded ${reviewedRows.length} reviewed entries.`);
    } catch {
      toast.error('Failed to export CSV.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    try {
      await deleteTask(taskId);
      toast.success('Task deleted.');
      router.push('/admin');
    } catch {
      toast.error('Failed to delete task.');
    }
    setDeleting(false);
  };

  if (!task) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const statusLabel: Record<string, string> = {
    active: 'In Progress',
    completed: 'Completed',
    under_review: 'Under Review',
    approved: 'Approved',
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{task.name}</h1>
          {task.description && <p className="text-muted-foreground">{task.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Badge>{statusLabel[task.status]}</Badge>
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Button
            variant={confirmDelete ? 'destructive' : 'outline'}
            onClick={handleDelete}
            disabled={deleting}
            onBlur={() => setConfirmDelete(false)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {deleting ? 'Deleting...' : confirmDelete ? 'Confirm Delete' : 'Delete'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Work Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressBar
              current={progress.completedRows + progress.passedRows}
              total={progress.totalRows}
            />
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <span>Done: {progress.completedRows}</span>
              <span>PASS: {progress.passedRows}</span>
              <span>Pending: {progress.pendingRows}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Review Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressBar
              current={progress.confirmedRows}
              total={progress.completedRows}
            />
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <span>Completed: {progress.confirmedRows}</span>
              <span>Unfinished: {progress.rejectedRows}</span>
              <span>Awaiting: {progress.pendingReviewRows}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Task Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Filename</span>
            <span>{task.csvFileName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Rows</span>
            <span>{task.totalRows} rows</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Column Settings</span>
            <span>
              {task.columns.filter((c) => c.mode === 'read').length} read /
              {task.columns.filter((c) => c.mode === 'write').length} write
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
