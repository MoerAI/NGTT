'use client';

import { useEffect, useState, use } from 'react';
import { rejectRowAndCopyToRejectionTask } from '@/lib/firebase/firestore';
import { useRows } from '@/lib/hooks/useRows';
import { useTaskDetail } from '@/lib/hooks/useTask';
import { useAuth } from '@/lib/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { ProgressBar } from '@/components/common/ProgressBar';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, ArrowRight, Check, X, Pencil } from 'lucide-react';
import type { TaskRow } from '@/lib/types';

export default function ReviewerTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const { user } = useAuth();
  const { task } = useTaskDetail(taskId);
  const { rows, loading: rowsLoading, reviewRow, reviewRejectionRow, saveRow } = useRows(taskId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [processing, setProcessing] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [filterMode, setFilterMode] = useState<'all' | 'completed' | 'passed'>('all');

  const filteredRows = filterMode === 'all'
    ? rows
    : rows.filter((r) => {
        if (filterMode === 'completed') return r.workerStatus === 'completed';
        if (filterMode === 'passed') return r.workerStatus === 'passed';
        return true;
      });

  const currentRow = filteredRows[currentIndex];

  useEffect(() => {
    setReviewComment('');
    setIsEditing(false);
  }, [currentRow?.id]);

  const readColumns = task?.columns.filter((c) => c.mode === 'read') || [];
  const writeColumns = task?.columns.filter((c) => c.mode === 'write') || [];

  const completedRows = rows.filter((r) => r.workerStatus === 'completed');
  const passedRows = rows.filter((r) => r.workerStatus === 'passed');
  const confirmedCount = rows.filter((r) => r.reviewStatus === 'confirmed').length;

  const handleConfirm = async () => {
    if (!currentRow || !task) return;
    setProcessing(true);

    let success: boolean;
    if (task.isRejectionTask && task.parentTaskId && currentRow.sourceRowId) {
      success = await reviewRejectionRow(currentRow.id, 'confirmed', task.parentTaskId, currentRow.sourceRowId);
    } else {
      success = await reviewRow(currentRow.id, 'confirmed');
    }

    if (success) {
      toast.success(`Row ${currentRow.index + 1} Approved`);
      if (currentIndex < filteredRows.length - 1) {
        setCurrentIndex(currentIndex + 1);
      }
    } else {
      toast.error('Failed to approve.');
    }
    setProcessing(false);
  };

  const handleReject = async () => {
    if (!currentRow || !task || !user) return;
    if (!reviewComment.trim()) {
      toast.error('Please enter a rejection comment.');
      return;
    }
    setProcessing(true);

    try {
      if (task.isRejectionTask && task.parentTaskId && currentRow.sourceRowId) {
        await reviewRejectionRow(currentRow.id, 'rejected', task.parentTaskId, currentRow.sourceRowId, reviewComment.trim());
      } else {
        await rejectRowAndCopyToRejectionTask(taskId, currentRow.id, reviewComment.trim(), task, user.uid);
      }
      toast.success(`Row ${currentRow.index + 1} Rejected`);
      if (currentIndex < filteredRows.length - 1) {
        setCurrentIndex(currentIndex + 1);
      }
    } catch {
      toast.error('Failed to reject.');
    }

    setProcessing(false);
  };

  const goToNextPendingReview = () => {
    const nextIdx = filteredRows.findIndex(
      (r, i) => i > currentIndex && r.workerStatus === 'completed' && r.reviewStatus === 'pending'
    );
    if (nextIdx >= 0) {
      setCurrentIndex(nextIdx);
    } else {
      const fromStart = filteredRows.findIndex(
        (r) => r.workerStatus === 'completed' && r.reviewStatus === 'pending'
      );
      if (fromStart >= 0) setCurrentIndex(fromStart);
      else toast.info('No items awaiting review.');
    }
  };

  const handleJump = () => {
    const idx = parseInt(jumpInput, 10) - 1;
    if (idx >= 0 && idx < filteredRows.length) {
      setCurrentIndex(idx);
      setJumpInput('');
    } else {
      toast.error(`Enter a number between 1 and ${filteredRows.length}.`);
    }
  };

  const handleFilterChange = (mode: 'all' | 'completed' | 'passed') => {
    setFilterMode(mode);
    setCurrentIndex(0);
  };

  if (rowsLoading || !task) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const reviewStatusBadge = (row: TaskRow) => {
    switch (row.reviewStatus) {
      case 'confirmed':
        return <Badge variant="default" className="bg-green-600">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="outline">Unreviewed</Badge>;
    }
  };

  const workerStatusBadge = (row: TaskRow) => {
    switch (row.workerStatus) {
      case 'completed':
        return <Badge variant="default">Completed</Badge>;
      case 'passed':
        return <Badge variant="secondary">PASS</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{task.name}</h1>
            {task.isRejectionTask && (
              <Badge variant="destructive" className="text-xs">Rejections</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">Review Screen</p>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">No items for this filter.</p>
      ) : currentRow ? (
        <>
          <div className="rounded-lg border overflow-hidden">
            {readColumns.length > 0 && (
              <div className="bg-blue-50 border-b border-blue-100">
                <div className="px-4 py-2 bg-blue-100/70 border-b border-blue-200">
                  <span className="text-sm font-semibold text-blue-800">📖 Read Section</span>
                </div>
                <div className="divide-y divide-blue-100">
                  {readColumns.map((col) => (
                    <div key={col.name} className="px-5 py-3">
                      <p className="text-xs font-medium text-blue-600 mb-1.5">{col.name}</p>
                      <p className="text-base leading-relaxed whitespace-pre-wrap text-gray-900">
                        {currentRow.readData[col.name] || '-'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-emerald-50">
              <div className="px-4 py-2 bg-emerald-100/70 border-b border-emerald-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-800">📝 Worker Input Data</span>
                {currentRow?.workerStatus === 'completed' && !isEditing && (
                  <Button variant="outline" size="sm" onClick={() => {
                    setIsEditing(true);
                    setEditValues(currentRow.writeData || {});
                  }}>
                    <Pencil className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                )}
              </div>
              <div className="divide-y divide-emerald-100">
                {writeColumns.map((col) => (
                  <div key={col.name} className="px-5 py-3">
                    <p className="text-xs font-medium text-emerald-600 mb-1.5">{col.name}</p>
                    {isEditing ? (
                      <Textarea
                        value={editValues[col.name] || ''}
                        onChange={(e) => setEditValues(prev => ({ ...prev, [col.name]: e.target.value }))}
                        rows={3}
                        className="bg-white text-base leading-relaxed"
                      />
                    ) : (
                      <p className="text-base leading-relaxed whitespace-pre-wrap text-gray-900">
                        {currentRow.writeData[col.name] || '-'}
                      </p>
                    )}
                  </div>
                ))}
                {isEditing && (
                  <div className="px-5 py-3 flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                    <Button size="sm" onClick={async () => {
                      if (!currentRow) return;
                      const success = await saveRow(currentRow.id, editValues);
                      if (success) {
                        toast.success('Changes saved');
                        setIsEditing(false);
                      } else {
                        toast.error('Failed to save changes');
                      }
                    }}>
                      Save
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {currentRow.workerStatus === 'passed' && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 mt-3">
              <p className="text-sm text-yellow-800 font-medium">
                This row was marked as PASS by the worker.
              </p>
            </div>
          )}

          {currentRow.workerStatus === 'completed' && (
            <div className="mt-4 rounded-lg border bg-gray-50 p-4 space-y-3">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Review Comment (required for rejection)</Label>
                <Textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Enter reason for rejection"
                  rows={2}
                  className="bg-white text-base"
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button
                  variant="destructive"
                  onClick={handleReject}
                  disabled={processing}
                  size="lg"
                >
                   <X className="h-4 w-4 mr-1" />
                  Reject
                </Button>
                <Button
                  onClick={handleConfirm}
                  disabled={processing}
                  size="lg"
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Check className="h-4 w-4 mr-1" />
                  Approve
                </Button>
              </div>
            </div>
          )}
        </>
      ) : null}

      <div className="mt-6 pt-4 border-t">
        {currentRow && (
          <div className="flex items-center gap-2 mb-3">
            {workerStatusBadge(currentRow)}
            {reviewStatusBadge(currentRow)}
            {currentRow.reviewComment && (
              <span className={`text-sm ml-2 ${
                currentRow.reviewStatus === 'confirmed' ? 'text-green-700' : 'text-red-700'
              }`}>
                — {currentRow.reviewComment}
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <ProgressBar
            current={completedRows.length + passedRows.length}
            total={rows.length}
            label="Worker Progress"
          />
          <ProgressBar
            current={confirmedCount}
            total={completedRows.length}
            label="Review Progress"
          />
        </div>

        <div className="flex gap-2 mt-3">
          <Button
            variant={filterMode === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleFilterChange('all')}
          >
            All ({rows.length})
          </Button>
          <Button
            variant={filterMode === 'completed' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleFilterChange('completed')}
          >
            Completed ({completedRows.length})
          </Button>
          <Button
            variant={filterMode === 'passed' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleFilterChange('passed')}
          >
            PASS ({passedRows.length})
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-wrap mt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentIndex(Math.min(filteredRows.length - 1, currentIndex + 1))}
            disabled={currentIndex === filteredRows.length - 1}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <span className="text-sm text-muted-foreground">
            {filteredRows.length > 0 ? currentIndex + 1 : 0} / {filteredRows.length}
          </span>
          <Separator orientation="vertical" className="h-6" />
          <div className="flex items-center gap-1">
            <Input
              type="number"
              placeholder="#"
              className="w-20 h-8 text-sm"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJump()}
            />
            <Button variant="outline" size="sm" onClick={handleJump}>
              Go
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={goToNextPendingReview}>
            <ArrowRight className="h-4 w-4 mr-1" />
            Go to Unreviewed
          </Button>
        </div>
      </div>
    </div>
  );
}
