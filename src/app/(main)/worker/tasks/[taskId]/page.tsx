'use client';

import { useEffect, useState, useMemo, use } from 'react';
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

export default function WorkerTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const { task } = useTaskDetail(taskId);
  const { rows: allRows, loading: rowsLoading, saveRow, passRow, saveRejectionRow } = useRows(taskId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [writeValues, setWriteValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [jumpInput, setJumpInput] = useState('');

  const rows = useMemo(() => {
    if (task?.isRejectionTask) return allRows;
    return allRows.filter((r) => r.reviewStatus !== 'rejected');
  }, [allRows, task?.isRejectionTask]);

  const currentRow = rows[currentIndex];

  useEffect(() => {
    if (currentRow) {
      setWriteValues(currentRow.writeData || {});
    }
  }, [currentRow?.id]);

  const writeColumns = task?.columns.filter((c) => c.mode === 'write') || [];
  const readColumns = task?.columns.filter((c) => c.mode === 'read') || [];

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
        toast.error(`"${col.name}" 컬럼의 최소 글자 수(${cfg.minCharLimit}자) 이상 입력해야 합니다. (현재 ${charCount}자)`);
        return false;
      }
      if (cfg?.charLimit && charCount > cfg.charLimit) {
        toast.error(`"${col.name}" 컬럼의 최대 글자 수(${cfg.charLimit}자)를 초과했습니다.`);
        return false;
      }
      if (cfg?.minWordLimit && wordCount < cfg.minWordLimit) {
        toast.error(`"${col.name}" 컬럼의 최소 단어 수(${cfg.minWordLimit}개) 이상 입력해야 합니다. (현재 ${wordCount}개)`);
        return false;
      }
      if (cfg?.wordLimit && wordCount > cfg.wordLimit) {
        toast.error(`"${col.name}" 컬럼의 최대 단어 수(${cfg.wordLimit}개)를 초과했습니다.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveAndNext = async () => {
    if (!currentRow || !validateWriteData()) return;
    setSaving(true);

    let success: boolean;
    if (task?.isRejectionTask && task.parentTaskId && currentRow.sourceRowId) {
      success = await saveRejectionRow(currentRow.id, writeValues, task.parentTaskId, currentRow.sourceRowId);
    } else {
      success = await saveRow(currentRow.id, writeValues);
    }

    if (success) {
      toast.success('저장되었습니다.');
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
      toast.info('해당 Row를 PASS 처리했습니다.');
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
      toast.error(`1~${rows.length} 사이의 번호를 입력하세요.`);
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
    return <p className="text-center text-muted-foreground py-12">이 Task에 데이터가 없습니다.</p>;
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
              ? '완료'
              : currentRow.workerStatus === 'passed'
              ? 'PASS'
              : '미작업'}
          </Badge>
        )}
      </div>

      {currentRow?.reviewComment && (currentRow.reviewStatus === 'rejected' || task.isRejectionTask) && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-3">
          <p className="text-sm text-red-700 font-semibold">검수자 코멘트:</p>
          <p className="text-sm text-red-800 mt-1">{currentRow.reviewComment}</p>
        </div>
      )}

      <div className="rounded-lg border overflow-hidden">
        {readColumns.length > 0 && (
          <div className="bg-blue-50 border-b border-blue-100">
            <div className="px-4 py-2 bg-blue-100/70 border-b border-blue-200">
              <span className="text-sm font-semibold text-blue-800">📖 읽기 영역</span>
            </div>
            <div className="divide-y divide-blue-100">
              {readColumns.map((col) => (
                <div key={col.name} className="px-5 py-3">
                  <p className="text-xs font-medium text-blue-600 mb-1.5">{col.name}</p>
                  <p className="text-base leading-relaxed whitespace-pre-wrap text-gray-900">
                    {currentRow?.readData[col.name] || '-'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-amber-50">
          <div className="px-4 py-2 bg-amber-100/70 border-b border-amber-200">
            <span className="text-sm font-semibold text-amber-800">✏️ 쓰기 영역</span>
          </div>
          <div className="px-5 py-4 space-y-4">
            {writeColumns.map((col) => (
              <WriteField
                key={col.name}
                column={col}
                value={writeValues[col.name] || ''}
                onChange={(value) =>
                  setWriteValues((prev) => ({ ...prev, [col.name]: value }))
                }
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center mt-4">
        <Button
          variant="destructive"
          onClick={handlePass}
          disabled={saving}
        >
          <SkipForward className="h-4 w-4 mr-2" />
          I can&apos;t do
        </Button>
        <Button
          onClick={handleSaveAndNext}
          disabled={!isAllWriteFilled || saving}
          size="lg"
        >
          {saving ? '저장 중...' : '저장 & 다음'}
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      <div className="mt-6 pt-4 border-t">
        <ProgressBar current={completedCount} total={rows.length} label="전체 진행률" />

        <div className="flex items-center gap-2 flex-wrap mt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
          >
            <ChevronLeft className="h-4 w-4" />
            이전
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
              이동
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={goToLastCompleted}>
            <ArrowRight className="h-4 w-4 mr-1" />
            미작업 위치로
          </Button>
        </div>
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
            <SelectValue placeholder="선택하세요" />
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
          {charLabel && `${charCount}/${charLabel}자`}
          {charLabel && wordLabel && ' · '}
          {wordLabel && `${wordCount}/${wordLabel}단어`}
        </span>
      </div>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${column.name}을(를) 입력하세요`}
        rows={4}
        className={`bg-white text-base leading-relaxed ${
          hasError ? 'border-destructive' : hasWarning ? 'border-orange-400' : ''
        }`}
      />
    </div>
  );
}
