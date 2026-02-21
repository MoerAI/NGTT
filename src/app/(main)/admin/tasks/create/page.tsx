'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useTask } from '@/lib/hooks/useTask';
import { getAdminGroup } from '@/lib/utils/roleUtils';
import { parseCsvFile, type CsvParseResult } from '@/lib/utils/csvParser';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Upload, Plus, X } from 'lucide-react';
import type { ColumnConfig, ColumnMode, WriteInputType, Task } from '@/lib/types';

export default function TaskCreatePage() {
  const { user, groups } = useAuth();
  const { createTask, loading } = useTask();
  const router = useRouter();

  const adminGroup = user ? getAdminGroup(groups, user.uid) : null;

  const [taskName, setTaskName] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<CsvParseResult | null>(null);
  const [columns, setColumns] = useState<ColumnConfig[]>([]);
  const [workerUid, setWorkerUid] = useState('');

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await parseCsvFile(file);
      setCsvFile(file);
      setCsvData(result);
      setColumns(
        result.headers.map((name) => ({
          name,
          mode: 'read' as ColumnMode,
        }))
      );
      toast.success(`CSV 파일을 불러왔습니다. (${result.totalRows}행, ${result.headers.length}열)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'CSV 파일을 읽는데 실패했습니다.');
    }
  }, []);

  const updateColumnMode = (index: number, mode: ColumnMode) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === index
          ? {
              ...col,
              mode,
              writeConfig: mode === 'write' ? { type: 'text' as WriteInputType } : undefined,
            }
          : col
      )
    );
  };

  const updateWriteConfig = (index: number, field: string, value: unknown) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === index && col.writeConfig
          ? { ...col, writeConfig: { ...col.writeConfig, [field]: value } }
          : col
      )
    );
  };

  const addOption = (index: number) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === index && col.writeConfig
          ? {
              ...col,
              writeConfig: {
                ...col.writeConfig,
                options: [...(col.writeConfig.options || []), ''],
              },
            }
          : col
      )
    );
  };

  const updateOption = (colIndex: number, optIndex: number, value: string) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === colIndex && col.writeConfig
          ? {
              ...col,
              writeConfig: {
                ...col.writeConfig,
                options: col.writeConfig.options?.map((o, j) =>
                  j === optIndex ? value : o
                ),
              },
            }
          : col
      )
    );
  };

  const removeOption = (colIndex: number, optIndex: number) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === colIndex && col.writeConfig
          ? {
              ...col,
              writeConfig: {
                ...col.writeConfig,
                options: col.writeConfig.options?.filter((_, j) => j !== optIndex),
              },
            }
          : col
      )
    );
  };

  const handleSubmit = async () => {
    if (!adminGroup || !user || !csvData) return;

    if (!taskName.trim()) {
      toast.error('Task 이름을 입력하세요.');
      return;
    }
    if (!workerUid) {
      toast.error('작업자를 선택하세요.');
      return;
    }

    const writeColumns = columns.filter((c) => c.mode === 'write');
    if (writeColumns.length === 0) {
      toast.error('최소 1개의 쓰기 모드 컬럼이 필요합니다.');
      return;
    }

    const readColumnNames = columns.filter((c) => c.mode === 'read').map((c) => c.name);
    const writeColumnNames = columns.filter((c) => c.mode === 'write').map((c) => c.name);

    const csvRows = csvData.rows.map((row) => ({
      readData: Object.fromEntries(readColumnNames.map((name) => [name, row[name] || ''])),
      writeData: Object.fromEntries(writeColumnNames.map((name) => [name, row[name] || ''])),
    }));

    const taskData: Omit<Task, 'id' | 'createdAt'> = {
      groupId: adminGroup.id,
      name: taskName.trim(),
      description: taskDescription.trim() || '',
      csvFileName: csvFile!.name,
      columns,
      workerUid,
      totalRows: csvData.totalRows,
      status: 'active',
      createdBy: user.uid,
    };

    try {
      const taskId = await createTask(taskData, csvRows);
      if (taskId) {
        toast.success('Task가 생성되었습니다!');
        router.push('/admin');
      } else {
        toast.error('Task 생성에 실패했습니다. 다시 시도해주세요.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Task 생성 중 오류가 발생했습니다.');
    }
  };

  if (!adminGroup) {
    return <p className="text-center text-muted-foreground py-12">관리자 그룹이 없습니다.</p>;
  }

  const workers = adminGroup.members.filter((m) => m.roles.includes('worker'));

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold">Task 생성</h1>

      <Card>
        <CardHeader>
          <CardTitle>기본 정보</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Task 이름 *</Label>
            <Input
              placeholder="예: 감정 분류 작업"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>설명 (선택)</Label>
            <Input
              placeholder="Task에 대한 간단한 설명"
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>CSV 파일 업로드</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="border-2 border-dashed rounded-lg p-8 text-center">
            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-4">
              CSV 파일을 선택하세요
            </p>
            <Input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="max-w-xs mx-auto"
            />
            {csvData && (
              <p className="text-sm text-green-600 mt-2">
                {csvFile?.name} ({csvData.totalRows}행, {csvData.headers.length}열)
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {columns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>컬럼 설정</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {columns.map((col, index) => (
              <div key={col.name} className="space-y-3 p-4 rounded-lg border">
                <div className="font-medium">컬럼: &quot;{col.name}&quot;</div>

                <RadioGroup
                  value={col.mode}
                  onValueChange={(v) => updateColumnMode(index, v as ColumnMode)}
                  className="flex gap-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="hidden" id={`${index}-hidden`} />
                    <Label htmlFor={`${index}-hidden`}>숨기기</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="read" id={`${index}-read`} />
                    <Label htmlFor={`${index}-read`}>읽기모드</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="write" id={`${index}-write`} />
                    <Label htmlFor={`${index}-write`}>쓰기모드</Label>
                  </div>
                </RadioGroup>

                {col.mode === 'write' && col.writeConfig && (
                  <div className="ml-6 space-y-3 border-l-2 pl-4">
                    <div className="space-y-2">
                      <Label>입력 타입</Label>
                      <RadioGroup
                        value={col.writeConfig.type}
                        onValueChange={(v) => updateWriteConfig(index, 'type', v)}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="text" id={`${index}-text`} />
                          <Label htmlFor={`${index}-text`}>자유 텍스트</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="radio" id={`${index}-radio`} />
                          <Label htmlFor={`${index}-radio`}>라디오</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="dropdown" id={`${index}-dropdown`} />
                          <Label htmlFor={`${index}-dropdown`}>드롭다운</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {col.writeConfig.type === 'text' && (
                      <div className="space-y-3">
                        <div className="flex gap-4">
                          <div className="space-y-1 flex-1">
                            <Label>최소 글자 수</Label>
                            <Input
                              type="number"
                              placeholder="0"
                              min={0}
                              value={col.writeConfig.minCharLimit || ''}
                              onChange={(e) =>
                                updateWriteConfig(index, 'minCharLimit', e.target.value ? Number(e.target.value) : undefined)
                              }
                            />
                          </div>
                          <div className="space-y-1 flex-1">
                            <Label>최대 글자 수</Label>
                            <Input
                              type="number"
                              placeholder="미설정"
                              min={0}
                              value={col.writeConfig.charLimit || ''}
                              onChange={(e) =>
                                updateWriteConfig(index, 'charLimit', e.target.value ? Number(e.target.value) : undefined)
                              }
                            />
                          </div>
                        </div>
                        <div className="flex gap-4">
                          <div className="space-y-1 flex-1">
                            <Label>최소 단어 수</Label>
                            <Input
                              type="number"
                              placeholder="0"
                              min={0}
                              value={col.writeConfig.minWordLimit || ''}
                              onChange={(e) =>
                                updateWriteConfig(index, 'minWordLimit', e.target.value ? Number(e.target.value) : undefined)
                              }
                            />
                          </div>
                          <div className="space-y-1 flex-1">
                            <Label>최대 단어 수</Label>
                            <Input
                              type="number"
                              placeholder="미설정"
                              min={0}
                              value={col.writeConfig.wordLimit || ''}
                              onChange={(e) =>
                                updateWriteConfig(index, 'wordLimit', e.target.value ? Number(e.target.value) : undefined)
                              }
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {(col.writeConfig.type === 'radio' || col.writeConfig.type === 'dropdown') && (
                      <div className="space-y-2">
                        <Label>선택지</Label>
                        {(col.writeConfig.options || []).map((opt, optIdx) => (
                          <div key={optIdx} className="flex gap-2">
                            <Input
                              value={opt}
                              onChange={(e) => updateOption(index, optIdx, e.target.value)}
                              placeholder={`선택지 ${optIdx + 1}`}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeOption(index, optIdx)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                        <Button variant="outline" size="sm" onClick={() => addOption(index)}>
                          <Plus className="h-4 w-4 mr-1" />
                          선택지 추가
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {index < columns.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {columns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>담당자 지정</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>작업자 *</Label>
              <Select value={workerUid} onValueChange={setWorkerUid}>
                <SelectTrigger>
                  <SelectValue placeholder="작업자를 선택하세요" />
                </SelectTrigger>
                <SelectContent>
                  {workers.map((w) => (
                    <SelectItem key={w.uid} value={w.uid}>
                      {w.displayName} ({w.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {workers.length === 0 && (
                <p className="text-sm text-destructive">그룹에 작업자가 없습니다. 먼저 멤버를 초대하세요.</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              검수자는 그룹 내 검수자 역할을 가진 모든 멤버가 자동으로 참여합니다.
            </p>
          </CardContent>
        </Card>
      )}

      {columns.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={handleSubmit} disabled={loading} size="lg">
            {loading ? 'Task 생성 중...' : 'Task 생성'}
          </Button>
        </div>
      )}
    </div>
  );
}
