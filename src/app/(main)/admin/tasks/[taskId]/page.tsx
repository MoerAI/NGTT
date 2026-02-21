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
        toast.error('검수 완료된 데이터가 없습니다.');
        return;
      }

      const allColumns = task.columns.filter((c) => c.mode !== 'hidden');
      const headers = [...allColumns.map((c) => c.name), '검수결과'];

      const csvRows = reviewedRows.map((row) => {
        const rowData: Record<string, string> = {};
        for (const col of allColumns) {
          if (col.mode === 'read') {
            rowData[col.name] = row.readData[col.name] || '';
          } else {
            rowData[col.name] = row.writeData[col.name] || '';
          }
        }
        rowData['검수결과'] = row.reviewStatus === 'confirmed' ? '승인' : '반려';
        return rowData;
      });

      const csvContent = generateCsv(headers, csvRows);
      downloadCsv(`${task.name}_export.csv`, csvContent);
      toast.success(`검수 완료된 ${reviewedRows.length}건이 다운로드되었습니다.`);
    } catch {
      toast.error('CSV 내보내기에 실패했습니다.');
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
      toast.success('Task가 삭제되었습니다.');
      router.push('/admin');
    } catch {
      toast.error('Task 삭제에 실패했습니다.');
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
    active: '진행중',
    completed: '작업완료',
    under_review: '검수중',
    approved: '승인완료',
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
            CSV 내보내기
          </Button>
          <Button
            variant={confirmDelete ? 'destructive' : 'outline'}
            onClick={handleDelete}
            disabled={deleting}
            onBlur={() => setConfirmDelete(false)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {deleting ? '삭제 중...' : confirmDelete ? '정말 삭제' : '삭제'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">작업 진행률</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressBar
              current={progress.completedRows + progress.passedRows}
              total={progress.totalRows}
            />
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <span>완료: {progress.completedRows}</span>
              <span>PASS: {progress.passedRows}</span>
              <span>미작업: {progress.pendingRows}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">검수 진행률</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressBar
              current={progress.confirmedRows}
              total={progress.completedRows}
            />
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <span>승인: {progress.confirmedRows}</span>
              <span>반려: {progress.rejectedRows}</span>
              <span>대기: {progress.pendingReviewRows}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Task 정보</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">파일명</span>
            <span>{task.csvFileName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">총 행 수</span>
            <span>{task.totalRows}행</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">컬럼 설정</span>
            <span>
              읽기 {task.columns.filter((c) => c.mode === 'read').length}개 /
              쓰기 {task.columns.filter((c) => c.mode === 'write').length}개
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
