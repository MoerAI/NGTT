'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { useTask } from '@/lib/hooks/useTask';
import { getAdminGroup } from '@/lib/utils/roleUtils';
import { parseCsvFile, type CsvParseResult } from '@/lib/utils/csvParser';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
  const [disableSkip, setDisableSkip] = useState(false);
  const [alternatingMode, setAlternatingMode] = useState(false);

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
          mode: 'hidden' as ColumnMode,
        }))
      );
      toast.success(`Loaded CSV file (${result.totalRows} rows, ${result.headers.length} columns).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to read CSV file.');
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
      toast.error('Please enter a task name.');
      return;
    }
    if (!workerUid) {
      toast.error('Please select a worker.');
      return;
    }

    const writeColumns = columns.filter((c) => c.mode === 'write');
    if (writeColumns.length === 0) {
      toast.error('At least one write mode column is required.');
      return;
    }

    const readColumnNames = columns.filter((c) => c.mode === 'read').map((c) => c.name);
    const hiddenColumnNames = columns.filter((c) => c.mode === 'hidden').map((c) => c.name);
    const writeColumnNames = columns.filter((c) => c.mode === 'write').map((c) => c.name);

    const csvRows = csvData.rows.map((row) => ({
      // Include hidden columns in readData so they can be exported later
      readData: Object.fromEntries(
        [...readColumnNames, ...hiddenColumnNames].map((name) => [name, row[name] || ''])
      ),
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
      allowSkip: !disableSkip,
      alternatingMode,
    };

    try {
      const taskId = await createTask(taskData, csvRows);
      if (taskId) {
        toast.success('Task created!');
        router.push('/admin');
      } else {
        toast.error('Failed to create task. Please try again.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An error occurred while creating the task.');
    }
  };

  if (!adminGroup) {
    return <p className="text-center text-muted-foreground py-12">No admin group found.</p>;
  }

  const workers = adminGroup.members.filter((m) => m.roles.includes('worker'));

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold">Create Task</h1>

      <Card>
        <CardHeader>
          <CardTitle>Basic Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Task Name *</Label>
            <Input
              placeholder="e.g. Sentiment Classification"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Description (Optional)</Label>
            <Input
              placeholder="Brief description of the task"
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Upload CSV File</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="border-2 border-dashed rounded-lg p-8 text-center">
            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-4">
              Select a CSV file
            </p>
            <Input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="max-w-xs mx-auto"
            />
            {csvData && (
              <p className="text-sm text-green-600 mt-2">
                {csvFile?.name} ({csvData.totalRows} rows, {csvData.headers.length} columns)
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {columns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Column Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {columns.map((col, index) => (
              <div key={col.name} className="space-y-3 p-4 rounded-lg border">
                <div className="font-medium">Column: &quot;{col.name}&quot;</div>

                <RadioGroup
                  value={col.mode}
                  onValueChange={(v) => updateColumnMode(index, v as ColumnMode)}
                  className="flex gap-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="hidden" id={`${index}-hidden`} />
                    <Label htmlFor={`${index}-hidden`}>Hidden</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="read" id={`${index}-read`} />
                    <Label htmlFor={`${index}-read`}>Read Mode</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="write" id={`${index}-write`} />
                    <Label htmlFor={`${index}-write`}>Write Mode</Label>
                  </div>
                </RadioGroup>

                {col.mode === 'write' && col.writeConfig && (
                  <div className="ml-6 space-y-3 border-l-2 pl-4">
                    <div className="space-y-2">
                      <Label>Input Type</Label>
                      <RadioGroup
                        value={col.writeConfig.type}
                        onValueChange={(v) => updateWriteConfig(index, 'type', v)}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="text" id={`${index}-text`} />
                          <Label htmlFor={`${index}-text`}>Free Text</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="radio" id={`${index}-radio`} />
                          <Label htmlFor={`${index}-radio`}>Radio</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="dropdown" id={`${index}-dropdown`} />
                          <Label htmlFor={`${index}-dropdown`}>Dropdown</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {col.writeConfig.type === 'text' && (
                      <div className="space-y-3">
                        <div className="flex gap-4">
                          <div className="space-y-1 flex-1">
                            <Label>Min Characters</Label>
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
                            <Label>Max Characters</Label>
                            <Input
                              type="number"
                              placeholder="Not set"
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
                            <Label>Min Words</Label>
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
                            <Label>Max Words</Label>
                            <Input
                              type="number"
                              placeholder="Not set"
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
                        <Label>Options</Label>
                        {(col.writeConfig.options || []).map((opt, optIdx) => (
                          <div key={optIdx} className="flex gap-2">
                            <Input
                              value={opt}
                              onChange={(e) => updateOption(index, optIdx, e.target.value)}
                              placeholder={`Option ${optIdx + 1}`}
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
                          Add Option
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
            <CardTitle>Task Options</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="disable-skip"
                  checked={disableSkip}
                  onCheckedChange={(checked) => setDisableSkip(checked === true)}
                />
                <Label htmlFor="disable-skip" className="cursor-pointer">
                  I can&apos;t do 비활성화
                </Label>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                체크 시 작업자가 &quot;I can&apos;t do&quot; 버튼을 사용할 수 없습니다.
              </p>
            </div>

            <div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="alternating-mode"
                  checked={alternatingMode}
                  onCheckedChange={(checked) => setAlternatingMode(checked === true)}
                />
                <Label htmlFor="alternating-mode" className="cursor-pointer">
                  Alternating Read / Write Mode
                </Label>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                When enabled, the labeling screen renders Read and Write sections in the column
                order configured above (e.g. Read 1 → Write 1 → Read 2 → Write 2), instead of
                grouping all Read columns followed by all Write columns.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {columns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Assign Worker</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Worker *</Label>
              <Select value={workerUid} onValueChange={setWorkerUid}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a worker" />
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
                <p className="text-sm text-destructive">No workers in the group. Please invite members first.</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              All members with the reviewer role in the group will automatically participate as reviewers.
            </p>
          </CardContent>
        </Card>
      )}

      {columns.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={handleSubmit} disabled={loading} size="lg">
            {loading ? 'Creating Task...' : 'Create Task'}
          </Button>
        </div>
      )}
    </div>
  );
}
