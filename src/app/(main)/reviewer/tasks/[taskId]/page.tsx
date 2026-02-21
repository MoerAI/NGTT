'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { getTask } from '@/lib/firebase/firestore';
import { useRows } from '@/lib/hooks/useRows';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ProgressBar } from '@/components/common/ProgressBar';
import { toast } from 'sonner';
import { Check, X, Eye, MessageSquare } from 'lucide-react';
import type { Task, TaskRow, ColumnConfig } from '@/lib/types';

export default function ReviewerTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const [task, setTask] = useState<Task | null>(null);
  const { rows, loading, reviewRow } = useRows(taskId, true);
  const [selectedRow, setSelectedRow] = useState<TaskRow | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    getTask(taskId).then(setTask);
  }, [taskId]);

  const completedRows = rows.filter((r) => r.workerStatus === 'completed');
  const passedRows = rows.filter((r) => r.workerStatus === 'passed');
  const pendingRows = rows.filter((r) => r.workerStatus === 'pending');

  const readColumns = task?.columns.filter((c) => c.mode === 'read') || [];
  const writeColumns = task?.columns.filter((c) => c.mode === 'write') || [];

  const handleOpenRow = (row: TaskRow) => {
    setSelectedRow(row);
    setReviewComment('');
    setDialogOpen(true);
  };

  const handleConfirm = async () => {
    if (!selectedRow) return;
    setProcessing(true);
    const success = await reviewRow(selectedRow.id, 'confirmed');
    if (success) {
      toast.success(`Row ${selectedRow.index + 1} 승인 완료`);
      setDialogOpen(false);
    }
    setProcessing(false);
  };

  const handleReject = async () => {
    if (!selectedRow) return;
    if (!reviewComment.trim()) {
      toast.error('반려 코멘트를 입력해주세요.');
      return;
    }
    setProcessing(true);
    const success = await reviewRow(selectedRow.id, 'rejected', reviewComment.trim());
    if (success) {
      toast.success(`Row ${selectedRow.index + 1} 반려 완료`);
      setDialogOpen(false);
    }
    setProcessing(false);
  };

  if (loading || !task) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const confirmedCount = rows.filter((r) => r.reviewStatus === 'confirmed').length;

  const reviewStatusBadge = (row: TaskRow) => {
    switch (row.reviewStatus) {
      case 'confirmed':
        return <Badge variant="default" className="bg-green-600">승인</Badge>;
      case 'rejected':
        return <Badge variant="destructive">반려</Badge>;
      default:
        return <Badge variant="outline">미검수</Badge>;
    }
  };

  const RowList = ({ rowList, emptyMessage }: { rowList: TaskRow[]; emptyMessage: string }) => (
    <div className="space-y-2">
      {rowList.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">{emptyMessage}</p>
      ) : (
        rowList.map((row) => (
          <div
            key={row.id}
            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
            onClick={() => handleOpenRow(row)}
          >
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">Row {row.index + 1}</span>
              {reviewStatusBadge(row)}
              {row.reviewComment && (
                <MessageSquare className="h-3 w-3 text-muted-foreground" />
              )}
            </div>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold">{task.name}</h1>
        <p className="text-sm text-muted-foreground">검수 화면</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <ProgressBar
          current={completedRows.length + passedRows.length}
          total={rows.length}
          label="작업자 진행률"
        />
        <ProgressBar
          current={confirmedCount}
          total={completedRows.length}
          label="검수 진행률"
        />
      </div>

      <Tabs defaultValue="completed">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="completed">
            작업완료 ({completedRows.length})
          </TabsTrigger>
          <TabsTrigger value="passed">
            PASS ({passedRows.length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            미작업 ({pendingRows.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="completed">
          <RowList rowList={completedRows} emptyMessage="작업 완료된 항목이 없습니다." />
        </TabsContent>
        <TabsContent value="passed">
          <RowList rowList={passedRows} emptyMessage="PASS된 항목이 없습니다." />
        </TabsContent>
        <TabsContent value="pending">
          <RowList rowList={pendingRows} emptyMessage="미작업 항목이 없습니다." />
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Row {selectedRow ? selectedRow.index + 1 : ''} 상세</DialogTitle>
          </DialogHeader>

          {selectedRow && (
            <div className="space-y-4 pt-2">
              {readColumns.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-medium text-sm text-muted-foreground">읽기 데이터</h3>
                  {readColumns.map((col) => (
                    <div key={col.name} className="bg-muted/50 rounded p-3">
                      <Label className="text-xs text-muted-foreground">{col.name}</Label>
                      <p className="text-sm whitespace-pre-wrap mt-1">
                        {selectedRow.readData[col.name] || '-'}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <h3 className="font-medium text-sm text-muted-foreground">작업자 입력 데이터</h3>
                {writeColumns.map((col) => (
                  <div key={col.name} className="bg-blue-50 rounded p-3">
                    <Label className="text-xs text-muted-foreground">{col.name}</Label>
                    <p className="text-sm whitespace-pre-wrap mt-1">
                      {selectedRow.writeData[col.name] || '-'}
                    </p>
                  </div>
                ))}
              </div>

              {selectedRow.workerStatus === 'passed' && (
                <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
                  <p className="text-sm text-yellow-800 font-medium">
                    이 Row는 작업자가 PASS 처리했습니다.
                  </p>
                </div>
              )}

              {selectedRow.workerStatus === 'completed' && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label>검수 코멘트 (반려 시 필수)</Label>
                    <Textarea
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="반려 사유를 입력하세요"
                      rows={2}
                    />
                  </div>

                  <div className="flex gap-2 justify-end">
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={processing}
                    >
                      <X className="h-4 w-4 mr-1" />
                      반려
                    </Button>
                    <Button
                      onClick={handleConfirm}
                      disabled={processing}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Check className="h-4 w-4 mr-1" />
                      승인
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
