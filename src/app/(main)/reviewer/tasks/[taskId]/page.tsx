'use client';

import { useEffect, useState, use } from 'react';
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
import { ChevronLeft, ChevronRight, ArrowRight, Check, X, Pencil, Send } from 'lucide-react';
import type { TaskRow, ColumnReviewEntry, ColumnConfig } from '@/lib/types';

interface ColumnReviewState {
  status: 'confirmed' | 'rejected' | null;
  comment: string;
}

type ColumnGroup =
  | { mode: 'read'; columns: ColumnConfig[] }
  | { mode: 'write'; columns: ColumnConfig[] };

function groupConsecutiveColumns(columns: ColumnConfig[]): ColumnGroup[] {
  const groups: ColumnGroup[] = [];
  for (const col of columns) {
    if (col.mode !== 'read' && col.mode !== 'write') continue;
    const last = groups[groups.length - 1];
    if (last && last.mode === col.mode) {
      last.columns.push(col);
    } else {
      groups.push({ mode: col.mode, columns: [col] });
    }
  }
  return groups;
}

export default function ReviewerTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const { user } = useAuth();
  const { task } = useTaskDetail(taskId);
  const { rows, loading: rowsLoading, reviewRow, saveRow } = useRows(taskId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [filterMode, setFilterMode] = useState<'all' | 'completed' | 'passed'>('all');
  const [columnReviews, setColumnReviews] = useState<Record<string, ColumnReviewState>>({});

  const filteredRows = filterMode === 'all'
    ? rows
    : rows.filter((r) => {
        if (filterMode === 'completed') return r.workerStatus === 'completed';
        if (filterMode === 'passed') return r.workerStatus === 'passed';
        return true;
      });

  const currentRow = filteredRows[currentIndex];

  const readColumns = task?.columns.filter((c) => c.mode === 'read') || [];
  const writeColumns = task?.columns.filter((c) => c.mode === 'write') || [];
  const alternatingGroups = task?.alternatingMode
    ? groupConsecutiveColumns(task.columns)
    : null;

  // Initialize per-column review state when row changes
  useEffect(() => {
    setIsEditing(false);
    if (currentRow && writeColumns.length > 0) {
      const initial: Record<string, ColumnReviewState> = {};
      for (const col of writeColumns) {
        const existing = currentRow.columnReviewData?.[col.name];
        if (existing) {
          initial[col.name] = { status: existing.status, comment: existing.comment || '' };
        } else {
          // Backward compatibility: if row has old-style reviewStatus, apply to all columns
          if (currentRow.reviewStatus === 'confirmed') {
            initial[col.name] = { status: 'confirmed', comment: '' };
          } else if (currentRow.reviewStatus === 'rejected') {
            initial[col.name] = { status: 'rejected', comment: currentRow.reviewComment || '' };
          } else {
            initial[col.name] = { status: null, comment: '' };
          }
        }
      }
      setColumnReviews(initial);
    } else {
      setColumnReviews({});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRow?.id]);

  const completedRows = rows.filter((r) => r.workerStatus === 'completed');
  const passedRows = rows.filter((r) => r.workerStatus === 'passed');
  const confirmedCount = rows.filter((r) => r.reviewStatus === 'confirmed').length;

  const setColumnStatus = (colName: string, status: 'confirmed' | 'rejected') => {
    setColumnReviews((prev) => ({
      ...prev,
      [colName]: { ...prev[colName], status, comment: status === 'confirmed' ? '' : (prev[colName]?.comment || '') },
    }));
  };

  const setColumnComment = (colName: string, comment: string) => {
    setColumnReviews((prev) => ({
      ...prev,
      [colName]: { ...prev[colName], comment },
    }));
  };

  const allColumnsReviewed = writeColumns.every((col) => columnReviews[col.name]?.status !== null && columnReviews[col.name]?.status !== undefined);
  const hasRejections = writeColumns.some((col) => columnReviews[col.name]?.status === 'rejected');

  // Validate: all rejected columns must have comments
  const allRejectionCommentsProvided = writeColumns
    .filter((col) => columnReviews[col.name]?.status === 'rejected')
    .every((col) => columnReviews[col.name]?.comment?.trim());

  const handleSubmitReview = async () => {
    if (!currentRow || !task || !user) return;

    if (!allColumnsReviewed) {
      toast.error('Please review all write columns before submitting.');
      return;
    }

    if (hasRejections && !allRejectionCommentsProvided) {
      toast.error('Please provide a rejection reason for all "Unfinished" columns.');
      return;
    }

    setProcessing(true);

    // Build columnReviewData (Firestore rejects undefined values, so omit comment for confirmed columns)
    const columnReviewData: Record<string, ColumnReviewEntry> = {};
    for (const col of writeColumns) {
      const review = columnReviews[col.name];
      const entry: ColumnReviewEntry = {
        status: review.status as 'confirmed' | 'rejected',
      };
      if (review.status === 'rejected' && review.comment.trim()) {
        entry.comment = review.comment.trim();
      }
      columnReviewData[col.name] = entry;
    }

    const overallStatus: 'confirmed' | 'rejected' = hasRejections ? 'rejected' : 'confirmed';

    // Build combined comment for backward compatibility
    const combinedComment = hasRejections
      ? writeColumns
          .filter((col) => columnReviews[col.name]?.status === 'rejected')
          .map((col) => `[${col.name}] ${columnReviews[col.name].comment.trim()}`)
          .join(' | ')
      : '';

    try {
      const success = await reviewRow(
        currentRow.id,
        overallStatus,
        overallStatus === 'rejected' ? combinedComment : undefined,
        columnReviewData
      );

      if (success) {
        toast.success(`Row ${currentRow.index + 1} review submitted.`);
        if (currentIndex < filteredRows.length - 1) {
          setCurrentIndex(currentIndex + 1);
        }
      } else {
        toast.error('Failed to submit review.');
      }
    } catch {
      toast.error('Failed to submit review.');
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
        return <Badge variant="default" className="bg-green-600">Completed</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Unfinished</Badge>;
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

  const columnReviewBadge = (colName: string, row: TaskRow) => {
    const colReview = row.columnReviewData?.[colName];
    if (!colReview) return null;
    if (colReview.status === 'confirmed') {
      return <Badge variant="default" className="bg-green-600 text-xs">Completed</Badge>;
    }
    if (colReview.status === 'rejected') {
      return <Badge variant="destructive" className="text-xs">Unfinished</Badge>;
    }
    return null;
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h1 className="text-xl font-bold">{task.name}</h1>
          <p className="text-sm text-muted-foreground">Review Screen</p>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">No items for this filter.</p>
      ) : currentRow ? (
        <>
          {(() => {
            const renderReadSection = (cols: ColumnConfig[], key: string) => (
              <div key={key} className="bg-blue-50">
                <div className="px-4 py-2 bg-blue-100/70 border-b border-blue-200">
                  <span className="text-sm font-semibold text-blue-800">📖 Read Section</span>
                </div>
                <div className="divide-y divide-blue-100">
                  {cols.map((col) => (
                    <div key={col.name} className="px-5 py-3">
                      <p className="text-xs font-medium text-blue-600 mb-1.5">{col.name}</p>
                      <p className="text-base leading-relaxed whitespace-pre-wrap text-gray-900">
                        {currentRow.readData[col.name] || '-'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );

            const renderWriteSection = (cols: ColumnConfig[], key: string) => (
              <div key={key} className="bg-emerald-50">
                <div className="px-4 py-2 bg-emerald-100/70 border-b border-emerald-200 flex items-center justify-between">
                  <span className="text-sm font-semibold text-emerald-800">📝 Worker Input Data</span>
                  {(currentRow?.workerStatus === 'completed' || currentRow?.reviewStatus === 'rejected') && !isEditing && (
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
                  {cols.map((col) => (
                    <div key={col.name} className="px-5 py-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs font-medium text-emerald-600">{col.name}</p>
                        {currentRow.reviewStatus !== 'pending' && columnReviewBadge(col.name, currentRow)}
                      </div>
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

                      {(currentRow.workerStatus === 'completed' || currentRow.reviewStatus === 'rejected') && !isEditing && (
                        <div className="mt-2 space-y-2">
                          <div className="flex gap-2">
                            <Button
                              variant={columnReviews[col.name]?.status === 'confirmed' ? 'default' : 'outline'}
                              size="sm"
                              className={columnReviews[col.name]?.status === 'confirmed' ? 'bg-green-600 hover:bg-green-700' : ''}
                              onClick={() => setColumnStatus(col.name, 'confirmed')}
                            >
                              <Check className="h-3 w-3 mr-1" />
                              Completed
                            </Button>
                            <Button
                              variant={columnReviews[col.name]?.status === 'rejected' ? 'destructive' : 'outline'}
                              size="sm"
                              onClick={() => setColumnStatus(col.name, 'rejected')}
                            >
                              <X className="h-3 w-3 mr-1" />
                              Unfinished
                            </Button>
                          </div>

                          {columnReviews[col.name]?.status === 'rejected' && (
                            <Textarea
                              value={columnReviews[col.name]?.comment || ''}
                              onChange={(e) => setColumnComment(col.name, e.target.value)}
                              placeholder={`Rejection reason for "${col.name}"`}
                              rows={2}
                              className="bg-white text-sm"
                            />
                          )}

                          {currentRow.columnReviewData?.[col.name]?.comment && currentRow.reviewStatus !== 'pending' && (
                            <p className="text-xs text-red-600 italic">
                              Previous comment: {currentRow.columnReviewData[col.name].comment}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );

            return (
              <div className="rounded-lg border overflow-hidden divide-y divide-border">
                {alternatingGroups
                  ? alternatingGroups.map((group, gIdx) =>
                      group.mode === 'read'
                        ? renderReadSection(group.columns, `read-${gIdx}`)
                        : renderWriteSection(group.columns, `write-${gIdx}`)
                    )
                  : (
                    <>
                      {readColumns.length > 0 && renderReadSection(readColumns, 'read-legacy')}
                      {renderWriteSection(writeColumns, 'write-legacy')}
                    </>
                  )}
                {isEditing && (
                  <div className="bg-emerald-50 px-5 py-3 flex gap-2 justify-end">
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
            );
          })()}

          {currentRow.workerStatus === 'passed' && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 mt-3">
              <p className="text-sm text-yellow-800 font-medium">
                This row was marked as PASS by the worker.
              </p>
            </div>
          )}

          {/* Submit Review button — only for completed or rejected rows */}
          {(currentRow.workerStatus === 'completed' || currentRow.reviewStatus === 'rejected') && !isEditing && (
            <div className="mt-4 flex justify-end">
              <Button
                onClick={handleSubmitReview}
                disabled={processing || !allColumnsReviewed || (hasRejections && !allRejectionCommentsProvided)}
                size="lg"
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Send className="h-4 w-4 mr-2" />
                {processing ? 'Submitting...' : 'Submit Review'}
              </Button>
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
