'use client';

import { useEffect, useState, use } from 'react';
import { useTaskDetail } from '@/lib/hooks/useTask';
import { useRows } from '@/lib/hooks/useRows';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ProgressBar } from '@/components/common/ProgressBar';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, SkipForward, ArrowRight } from 'lucide-react';
import type { ColumnConfig } from '@/lib/types';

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

export default function WorkerTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const { task } = useTaskDetail(taskId);
  const { rows: allRows, loading: rowsLoading, saveRow, passRow } = useRows(taskId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [writeValues, setWriteValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [jumpInput, setJumpInput] = useState('');

  const rows = allRows;

  const currentRow = rows[currentIndex];

  useEffect(() => {
    if (currentRow) {
      setWriteValues(currentRow.writeData || {});
    }
  }, [currentRow?.id]);

  const writeColumns = task?.columns.filter((c) => c.mode === 'write') || [];
  const readColumns = task?.columns.filter((c) => c.mode === 'read') || [];
  const alternatingGroups = task?.alternatingMode
    ? groupConsecutiveColumns(task.columns)
    : null;

  const completedCount = rows.filter((r) => r.workerStatus === 'completed' || r.workerStatus === 'passed').length;

  const isAllWriteFilled = writeColumns.every((col) => {
    const value = writeValues[col.name]?.trim();
    return value && value.length > 0;
  });

  const getCharCount = (value: string) => value.length;
  const getWordCount = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0;

  const validateWriteData = (): boolean => {
    for (const col of writeColumns) {
      const value = writeValues[col.name] || '';
      const charCount = getCharCount(value);
      const wordCount = getWordCount(value);
      const cfg = col.writeConfig;
      if (cfg?.minCharLimit && charCount < cfg.minCharLimit) {
        toast.error(`"${col.name}": Min ${cfg.minCharLimit} chars required (currently ${charCount}).`);
        return false;
      }
      if (cfg?.charLimit && charCount > cfg.charLimit) {
        toast.error(`"${col.name}": Max ${cfg.charLimit} chars exceeded.`);
        return false;
      }
      if (cfg?.minWordLimit && wordCount < cfg.minWordLimit) {
        toast.error(`"${col.name}": Min ${cfg.minWordLimit} words required (currently ${wordCount}).`);
        return false;
      }
      if (cfg?.wordLimit && wordCount > cfg.wordLimit) {
        toast.error(`"${col.name}": Max ${cfg.wordLimit} words exceeded.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveAndNext = async () => {
    if (!currentRow || !validateWriteData()) return;
    setSaving(true);

    const success = await saveRow(currentRow.id, writeValues);

    if (success) {
      toast.success('Saved.');
      if (currentIndex < rows.length - 1) {
        setCurrentIndex(currentIndex + 1);
      }
    }
    setSaving(false);
  };

  const handlePass = async () => {
    if (!currentRow) return;
    setSaving(true);

    const success = await passRow(currentRow.id);
    if (success) {
      toast.info('Row marked as PASS.');
      if (currentIndex < rows.length - 1) {
        setCurrentIndex(currentIndex + 1);
      }
    }
    setSaving(false);
  };

  const goToLastCompleted = () => {
    const lastCompleted = rows.findIndex(
      (r) => r.workerStatus === 'pending'
    );
    if (lastCompleted >= 0) {
      setCurrentIndex(lastCompleted);
    } else {
      setCurrentIndex(rows.length - 1);
    }
  };

  const handleJump = () => {
    const idx = parseInt(jumpInput, 10) - 1;
    if (idx >= 0 && idx < rows.length) {
      setCurrentIndex(idx);
      setJumpInput('');
    } else {
      toast.error(`Enter a number between 1 and ${rows.length}.`);
    }
  };

  if (rowsLoading || !task) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (rows.length === 0) {
    return <p className="text-center text-muted-foreground py-12">No data in this task.</p>;
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h1 className="text-xl font-bold">{task.name}</h1>
          <p className="text-sm text-muted-foreground">
            Row {currentIndex + 1} / {rows.length}
          </p>
        </div>
        {currentRow && (
          <Badge
            variant={
              currentRow.workerStatus === 'completed'
                ? 'default'
                : currentRow.workerStatus === 'passed'
                ? 'secondary'
                : 'outline'
            }
          >
            {currentRow.workerStatus === 'completed'
              ? 'Done'
              : currentRow.workerStatus === 'passed'
              ? 'PASS'
              : 'Pending'}
          </Badge>
        )}
      </div>

      {currentRow?.reviewComment && currentRow.reviewStatus === 'rejected' && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-3">
          <p className="text-sm text-red-700 font-semibold">Reviewer Comment:</p>
          <p className="text-sm text-red-800 mt-1">{currentRow.reviewComment}</p>
        </div>
      )}

      <div className="rounded-lg border overflow-hidden divide-y divide-border">
        {alternatingGroups
          ? alternatingGroups.map((group, gIdx) =>
              group.mode === 'read' ? (
                <ReadSectionBlock
                  key={`read-${gIdx}`}
                  columns={group.columns}
                  readData={currentRow?.readData}
                />
              ) : (
                <WriteSectionBlock
                  key={`write-${gIdx}`}
                  columns={group.columns}
                  writeValues={writeValues}
                  onChange={(name, value) =>
                    setWriteValues((prev) => ({ ...prev, [name]: value }))
                  }
                />
              )
            )
          : (
            <>
              {readColumns.length > 0 && (
                <ReadSectionBlock
                  columns={readColumns}
                  readData={currentRow?.readData}
                />
              )}
              <WriteSectionBlock
                columns={writeColumns}
                writeValues={writeValues}
                onChange={(name, value) =>
                  setWriteValues((prev) => ({ ...prev, [name]: value }))
                }
              />
            </>
          )}
      </div>

      <div className="flex justify-between items-center mt-4">
        {task.allowSkip !== false ? (
          <Button
            variant="destructive"
            onClick={handlePass}
            disabled={saving}
          >
            <SkipForward className="h-4 w-4 mr-2" />
            I can&apos;t do
          </Button>
        ) : (
          <div />
        )}
        <Button
          onClick={handleSaveAndNext}
          disabled={!isAllWriteFilled || saving}
          size="lg"
        >
          {saving ? 'Saving...' : 'Save & Next'}
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      <div className="mt-6 pt-4 border-t">
        <ProgressBar current={completedCount} total={rows.length} label="Overall Progress" />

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
          <Separator orientation="vertical" className="h-6" />
          <div className="flex items-center gap-1">
            <Input
              type="number"
              placeholder="Row #"
              className="w-20 h-8 text-sm"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJump()}
            />
            <Button variant="outline" size="sm" onClick={handleJump}>
              Go
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={goToLastCompleted}>
            <ArrowRight className="h-4 w-4 mr-1" />
            Go to Pending
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReadSectionBlock({
  columns,
  readData,
}: {
  columns: ColumnConfig[];
  readData: Record<string, string> | undefined;
}) {
  if (columns.length === 0) return null;
  return (
    <div className="bg-blue-50">
      <div className="px-4 py-2 bg-blue-100/70 border-b border-blue-200">
        <span className="text-sm font-semibold text-blue-800">📖 Read Section</span>
      </div>
      <div className="divide-y divide-blue-100">
        {columns.map((col) => (
          <div key={col.name} className="px-5 py-3">
            <p className="text-xs font-medium text-blue-600 mb-1.5">{col.name}</p>
            <p className="text-base leading-relaxed whitespace-pre-wrap text-gray-900">
              {readData?.[col.name] || '-'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function WriteSectionBlock({
  columns,
  writeValues,
  onChange,
}: {
  columns: ColumnConfig[];
  writeValues: Record<string, string>;
  onChange: (name: string, value: string) => void;
}) {
  if (columns.length === 0) return null;
  return (
    <div className="bg-amber-50">
      <div className="px-4 py-2 bg-amber-100/70 border-b border-amber-200">
        <span className="text-sm font-semibold text-amber-800">✏️ Write Section</span>
      </div>
      <div className="px-5 py-4 space-y-4">
        {columns.map((col) => (
          <WriteField
            key={col.name}
            column={col}
            value={writeValues[col.name] || ''}
            onChange={(value) => onChange(col.name, value)}
          />
        ))}
      </div>
    </div>
  );
}

function WriteField({
  column,
  value,
  onChange,
}: {
  column: ColumnConfig;
  value: string;
  onChange: (value: string) => void;
}) {
  const config = column.writeConfig;
  if (!config) return null;

  const charCount = value.length;
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  if (config.type === 'radio' && config.options) {
    return (
      <div className="space-y-2">
        <Label className="text-sm font-semibold text-amber-900">{column.name}</Label>
        <RadioGroup value={value} onValueChange={onChange}>
          {config.options.map((opt) => (
            <div key={opt} className="flex items-center space-x-2">
              <RadioGroupItem value={opt} id={`${column.name}-${opt}`} />
              <Label htmlFor={`${column.name}-${opt}`} className="text-base">{opt}</Label>
            </div>
          ))}
        </RadioGroup>
      </div>
    );
  }

  if (config.type === 'dropdown' && config.options) {
    return (
      <div className="space-y-2">
        <Label className="text-sm font-semibold text-amber-900">{column.name}</Label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="bg-white text-base">
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            {config.options.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  const charBelowMin = !!(config.minCharLimit && charCount < config.minCharLimit);
  const charAboveMax = !!(config.charLimit && charCount > config.charLimit);
  const wordBelowMin = !!(config.minWordLimit && wordCount < config.minWordLimit);
  const wordAboveMax = !!(config.wordLimit && wordCount > config.wordLimit);
  const hasError = charAboveMax || wordAboveMax;
  const hasWarning = charBelowMin || wordBelowMin;

  const charLabel = [
    config.minCharLimit ? `${config.minCharLimit}~` : '',
    config.charLimit ? `${config.charLimit}` : '',
  ].filter(Boolean).join('');
  const wordLabel = [
    config.minWordLimit ? `${config.minWordLimit}~` : '',
    config.wordLimit ? `${config.wordLimit}` : '',
  ].filter(Boolean).join('');

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <Label className="text-sm font-semibold text-amber-900">{column.name}</Label>
        <span className={`text-xs ${hasError ? 'text-red-600 font-semibold' : hasWarning ? 'text-orange-600' : 'text-amber-700'}`}>
          {charLabel && `${charCount}/${charLabel} chars`}
          {charLabel && wordLabel && ' · '}
          {wordLabel && `${wordCount}/${wordLabel} words`}
        </span>
      </div>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${column.name}`}
        rows={4}
        className={`bg-white text-base leading-relaxed ${
          hasError ? 'border-destructive' : hasWarning ? 'border-orange-400' : ''
        }`}
      />
    </div>
  );
}
