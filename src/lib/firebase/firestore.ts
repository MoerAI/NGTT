import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  writeBatch,
  serverTimestamp,
  onSnapshot,
  type DocumentData,
  type QueryConstraint,
  Timestamp,
} from 'firebase/firestore';
import { db } from './config';
import type {
  Group,
  GroupMember,
  Task,
  TaskRow,
  TaskStatus,
  ColumnConfig,
  ColumnReviewEntry,
  TaskProgress,
  Role,
} from '@/lib/types';

// ============================================================
// Groups
// ============================================================

export async function createGroup(name: string, adminUid: string, adminEmail: string, adminDisplayName: string): Promise<string> {
  const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

  const groupRef = await addDoc(collection(db, 'groups'), {
    name,
    adminUid,
    members: [
      {
        uid: adminUid,
        email: adminEmail,
        displayName: adminDisplayName,
        roles: ['admin'] as Role[],
      },
    ],
    inviteCode,
    createdAt: serverTimestamp(),
  });

  return groupRef.id;
}

export async function getGroup(groupId: string): Promise<Group | null> {
  const groupRef = doc(db, 'groups', groupId);
  const groupSnap = await getDoc(groupRef);
  if (!groupSnap.exists()) return null;
  return { id: groupSnap.id, ...groupSnap.data() } as Group;
}

export async function getUserGroups(uid: string): Promise<Group[]> {
  try {
    const groupsRef = collection(db, 'groups');
    const q = query(groupsRef);
    const snapshot = await getDocs(q);

    const groups: Group[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const members = data.members as GroupMember[];
      if (members.some((m) => m.uid === uid)) {
        groups.push({ id: docSnap.id, ...data } as Group);
      }
    });

    return groups;
  } catch (err) {
    console.warn('Failed to fetch groups from Firestore:', err);
    return [];
  }
}

export async function addMemberToGroup(
  groupId: string,
  member: GroupMember
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) throw new Error('Group not found.');

  // Check if member already exists
  const existingIdx = group.members.findIndex((m) => m.uid === member.uid);
  const updatedMembers = [...group.members];

  if (existingIdx >= 0) {
    // Merge roles
    const existingRoles = updatedMembers[existingIdx].roles;
    const newRoles = [...new Set([...existingRoles, ...member.roles])];
    updatedMembers[existingIdx] = { ...updatedMembers[existingIdx], roles: newRoles };
  } else {
    updatedMembers.push(member);
  }

  await updateDoc(doc(db, 'groups', groupId), { members: updatedMembers });
}

export async function removeMemberFromGroup(groupId: string, memberUid: string): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) throw new Error('Group not found.');

  const updatedMembers = group.members.filter((m) => m.uid !== memberUid);
  await updateDoc(doc(db, 'groups', groupId), { members: updatedMembers });
}

export async function updateMemberRoles(
  groupId: string,
  memberUid: string,
  roles: Role[]
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) throw new Error('Group not found.');

  const updatedMembers = group.members.map((m) =>
    m.uid === memberUid ? { ...m, roles } : m
  );

  await updateDoc(doc(db, 'groups', groupId), { members: updatedMembers });
}

export async function findUserByEmail(email: string): Promise<{ uid: string; email: string; displayName: string } | null> {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('email', '==', email));
  const snapshot = await getDocs(q);

  if (snapshot.empty) return null;

  const userDoc = snapshot.docs[0];
  return {
    uid: userDoc.id,
    email: userDoc.data().email,
    displayName: userDoc.data().displayName,
  };
}

// ============================================================
// Tasks
// ============================================================

/**
 * Recursively remove undefined values from an object (Firestore rejects undefined).
 */
function removeUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      cleaned[key] = value.map((item) =>
        item !== null && typeof item === 'object' && !Array.isArray(item)
          ? removeUndefined(item as Record<string, unknown>)
          : item
      );
    } else if (value !== null && typeof value === 'object') {
      cleaned[key] = removeUndefined(value as Record<string, unknown>);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export async function createTask(
  taskData: Omit<Task, 'id' | 'createdAt'>
): Promise<string> {
  const sanitized = removeUndefined(taskData as unknown as Record<string, unknown>);
  const taskRef = await addDoc(collection(db, 'tasks'), {
    ...sanitized,
    createdAt: serverTimestamp(),
  });
  return taskRef.id;
}

export async function getTask(taskId: string): Promise<Task | null> {
  const taskRef = doc(db, 'tasks', taskId);
  const taskSnap = await getDoc(taskRef);
  if (!taskSnap.exists()) return null;
  return { id: taskSnap.id, ...taskSnap.data() } as Task;
}

export async function getGroupTasks(groupId: string): Promise<Task[]> {
  const tasksRef = collection(db, 'tasks');
  const q = query(tasksRef, where('groupId', '==', groupId));
  const snapshot = await getDocs(q);
  const tasks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
  tasks.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() ?? 0;
    const bTime = b.createdAt?.toMillis?.() ?? 0;
    return bTime - aTime;
  });
  return tasks;
}

export async function getUserTasks(uid: string): Promise<Task[]> {
  const tasksRef = collection(db, 'tasks');
  const q = query(tasksRef, where('workerUid', '==', uid));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
}

export async function updateTaskStatus(taskId: string, status: Task['status']): Promise<void> {
  await updateDoc(doc(db, 'tasks', taskId), { status });
}

export async function deleteTask(taskId: string): Promise<void> {
  const rowsRef = collection(db, 'tasks', taskId, 'rows');
  const rowsSnap = await getDocs(rowsRef);

  const BATCH_SIZE = 450;
  for (let i = 0; i < rowsSnap.docs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = rowsSnap.docs.slice(i, i + BATCH_SIZE);
    for (const rowDoc of chunk) {
      batch.delete(rowDoc.ref);
    }
    await batch.commit();
  }

  await deleteDoc(doc(db, 'tasks', taskId));
}

// ============================================================
// Rows — Batch creation for CSV import
// ============================================================

export async function createTaskRows(
  taskId: string,
  rows: { index: number; readData: Record<string, string>; writeData: Record<string, string> }[]
): Promise<void> {
  // Firestore batch limit = 500 operations
  const BATCH_SIZE = 450;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = rows.slice(i, i + BATCH_SIZE);

    for (const row of chunk) {
      const rowRef = doc(collection(db, 'tasks', taskId, 'rows'));
      batch.set(rowRef, {
        index: row.index,
        readData: row.readData,
        writeData: row.writeData,
        workerStatus: 'pending',
        reviewStatus: 'pending',
        reviewComment: '',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }
}

export async function getTaskRows(taskId: string): Promise<TaskRow[]> {
  const rowsRef = collection(db, 'tasks', taskId, 'rows');
  const q = query(rowsRef, orderBy('index', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TaskRow));
}

export async function getTaskRow(taskId: string, rowId: string): Promise<TaskRow | null> {
  const rowRef = doc(db, 'tasks', taskId, 'rows', rowId);
  const rowSnap = await getDoc(rowRef);
  if (!rowSnap.exists()) return null;
  return { id: rowSnap.id, ...rowSnap.data() } as TaskRow;
}

export async function updateRowWriteData(
  taskId: string,
  rowId: string,
  writeData: Record<string, string>,
  workerStatus: 'completed' | 'passed' = 'completed'
): Promise<void> {
  await updateDoc(doc(db, 'tasks', taskId, 'rows', rowId), {
    writeData,
    workerStatus,
    updatedAt: serverTimestamp(),
  });
}

export async function updateRowReviewStatus(
  taskId: string,
  rowId: string,
  reviewStatus: 'confirmed' | 'rejected',
  reviewComment?: string,
  columnReviewData?: Record<string, ColumnReviewEntry>
): Promise<void> {
  const updateData: Record<string, unknown> = {
    reviewStatus,
    updatedAt: serverTimestamp(),
  };

  if (reviewComment !== undefined) {
    updateData.reviewComment = reviewComment;
  }

  if (columnReviewData !== undefined) {
    updateData.columnReviewData = removeUndefined(columnReviewData as unknown as Record<string, unknown>);
  }

  // Rejected rows are handled via the rejection task workflow.
  // Do NOT reset workerStatus here — the rejection task manages re-work.

  await updateDoc(doc(db, 'tasks', taskId, 'rows', rowId), updateData);
}

export async function passRow(taskId: string, rowId: string): Promise<void> {
  await updateDoc(doc(db, 'tasks', taskId, 'rows', rowId), {
    workerStatus: 'passed',
    updatedAt: serverTimestamp(),
  });
}

// ============================================================
// Task Progress
// ============================================================

export async function getTaskProgress(taskId: string): Promise<TaskProgress> {
  const rows = await getTaskRows(taskId);

  const progress: TaskProgress = {
    totalRows: rows.length,
    completedRows: 0,
    passedRows: 0,
    pendingRows: 0,
    confirmedRows: 0,
    rejectedRows: 0,
    pendingReviewRows: 0,
  };

  for (const row of rows) {
    switch (row.workerStatus) {
      case 'completed':
        progress.completedRows++;
        break;
      case 'passed':
        progress.passedRows++;
        break;
      case 'pending':
        progress.pendingRows++;
        break;
    }

    switch (row.reviewStatus) {
      case 'confirmed':
        progress.confirmedRows++;
        break;
      case 'rejected':
        progress.rejectedRows++;
        break;
      case 'pending':
        if (row.workerStatus === 'completed') {
          progress.pendingReviewRows++;
        }
        break;
    }
  }

  return progress;
}

// ============================================================
// Real-time listeners
// ============================================================

export function subscribeToTaskRows(
  taskId: string,
  callback: (rows: TaskRow[]) => void
): () => void {
  const rowsRef = collection(db, 'tasks', taskId, 'rows');
  const q = query(rowsRef, orderBy('index', 'asc'));

  return onSnapshot(q, (snapshot) => {
    const rows = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TaskRow));
    callback(rows);
  }, (error) => {
    console.error(`[subscribeToTaskRows] taskId=${taskId}:`, error);
  });
}

export function subscribeToGroup(
  groupId: string,
  callback: (group: Group | null) => void
): () => void {
  return onSnapshot(doc(db, 'groups', groupId), (snap) => {
    if (!snap.exists()) { callback(null); return; }
    callback({ id: snap.id, ...snap.data() } as Group);
  }, (error) => {
    console.error(`[subscribeToGroup] groupId=${groupId}:`, error);
  });
}

export function subscribeToUserGroups(
  uid: string,
  callback: (groups: Group[]) => void
): () => void {
  return onSnapshot(query(collection(db, 'groups')), (snapshot) => {
    const groups: Group[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const members = data.members as GroupMember[];
      if (members.some((m) => m.uid === uid)) {
        groups.push({ id: docSnap.id, ...data } as Group);
      }
    });
    callback(groups);
  }, (error) => {
    console.error(`[subscribeToUserGroups] uid=${uid}:`, error);
  });
}

export function subscribeToTask(
  taskId: string,
  callback: (task: Task | null) => void
): () => void {
  return onSnapshot(doc(db, 'tasks', taskId), (snap) => {
    if (!snap.exists()) { callback(null); return; }
    callback({ id: snap.id, ...snap.data() } as Task);
  }, (error) => {
    console.error(`[subscribeToTask] taskId=${taskId}:`, error);
  });
}

export function subscribeToGroupTasks(
  groupId: string,
  callback: (tasks: Task[]) => void
): () => void {
  const q = query(collection(db, 'tasks'), where('groupId', '==', groupId));
  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
    tasks.sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() ?? 0;
      const bTime = b.createdAt?.toMillis?.() ?? 0;
      return bTime - aTime;
    });
    callback(tasks);
  }, (error) => {
    console.error(`[subscribeToGroupTasks] groupId=${groupId}:`, error);
  });
}

export function subscribeToUserTasks(
  uid: string,
  callback: (tasks: Task[]) => void
): () => void {
  const q = query(collection(db, 'tasks'), where('workerUid', '==', uid));
  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
    callback(tasks);
  }, (error) => {
    console.error(`[subscribeToUserTasks] uid=${uid}:`, error);
  });
}

// ============================================================
// Rejection Task Workflow
// ============================================================

export async function createOrGetRejectionTask(
  originalTask: Task,
  reviewerUid: string
): Promise<string> {
  const q = query(
    collection(db, 'tasks'),
    where('parentTaskId', '==', originalTask.id),
    where('isRejectionTask', '==', true)
  );
  const snap = await getDocs(q);

  if (!snap.empty) return snap.docs[0].id;

  const rejectionData = removeUndefined({
    groupId: originalTask.groupId,
    name: `${originalTask.name}_Rejections`,
    description: `Collection of rejected items from [${originalTask.name}]`,
    csvFileName: originalTask.csvFileName,
    columns: originalTask.columns,
    workerUid: originalTask.workerUid,
    totalRows: 0,
    status: 'active' as TaskStatus,
    createdBy: reviewerUid,
    parentTaskId: originalTask.id,
    isRejectionTask: true,
  } as Record<string, unknown>);

  const ref = await addDoc(collection(db, 'tasks'), {
    ...rejectionData,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function rejectRowAndCopyToRejectionTask(
  originalTaskId: string,
  rowId: string,
  comment: string,
  originalTask: Task,
  reviewerUid: string,
  columnReviewData?: Record<string, ColumnReviewEntry>
): Promise<string> {
  const rejectionTaskId = await createOrGetRejectionTask(originalTask, reviewerUid);

  const originalRow = await getTaskRow(originalTaskId, rowId);
  if (!originalRow) throw new Error('Row not found.');

  const batch = writeBatch(db);

  const sanitizedColumnReview = columnReviewData
    ? removeUndefined(columnReviewData as unknown as Record<string, unknown>)
    : undefined;

  const originalRowUpdate: Record<string, unknown> = {
    reviewStatus: 'rejected',
    reviewComment: comment,
    updatedAt: serverTimestamp(),
  };
  if (sanitizedColumnReview !== undefined) {
    originalRowUpdate.columnReviewData = sanitizedColumnReview;
  }
  batch.update(doc(db, 'tasks', originalTaskId, 'rows', rowId), originalRowUpdate);

  const existingQ = query(
    collection(db, 'tasks', rejectionTaskId, 'rows'),
    where('sourceRowId', '==', rowId)
  );
  const existingSnap = await getDocs(existingQ);

  if (existingSnap.empty) {
    const newRowRef = doc(collection(db, 'tasks', rejectionTaskId, 'rows'));
    const newRowData: Record<string, unknown> = {
      index: originalRow.index,
      readData: originalRow.readData,
      writeData: originalRow.writeData,
      workerStatus: 'pending',
      reviewStatus: 'pending',
      reviewComment: comment,
      sourceRowId: rowId,
      updatedAt: serverTimestamp(),
    };
    if (sanitizedColumnReview !== undefined) {
      newRowData.columnReviewData = sanitizedColumnReview;
    }
    batch.set(newRowRef, newRowData);

    batch.update(doc(db, 'tasks', rejectionTaskId), {
      totalRows: (await getTaskRows(rejectionTaskId)).length + 1,
    });
  } else {
    const existingRowId = existingSnap.docs[0].id;
    const existingRowUpdate: Record<string, unknown> = {
      writeData: originalRow.writeData,
      workerStatus: 'pending',
      reviewStatus: 'pending',
      reviewComment: comment,
      updatedAt: serverTimestamp(),
    };
    if (sanitizedColumnReview !== undefined) {
      existingRowUpdate.columnReviewData = sanitizedColumnReview;
    }
    batch.update(doc(db, 'tasks', rejectionTaskId, 'rows', existingRowId), existingRowUpdate);
  }

  await batch.commit();
  return rejectionTaskId;
}

export async function saveRejectionTaskRow(
  rejectionTaskId: string,
  rowId: string,
  writeData: Record<string, string>,
  originalTaskId: string,
  sourceRowId: string
): Promise<void> {
  const batch = writeBatch(db);

  batch.update(doc(db, 'tasks', rejectionTaskId, 'rows', rowId), {
    writeData,
    workerStatus: 'completed',
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'tasks', originalTaskId, 'rows', sourceRowId), {
    writeData,
    workerStatus: 'completed',
    reviewStatus: 'pending',
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function reviewRejectionTaskRow(
  rejectionTaskId: string,
  rowId: string,
  status: 'confirmed' | 'rejected',
  originalTaskId: string,
  sourceRowId: string,
  comment?: string,
  columnReviewData?: Record<string, ColumnReviewEntry>
): Promise<void> {
  const batch = writeBatch(db);

  const sanitizedColumnReview = columnReviewData
    ? removeUndefined(columnReviewData as unknown as Record<string, unknown>)
    : undefined;

  const rejectionUpdate: Record<string, unknown> = {
    reviewStatus: status,
    updatedAt: serverTimestamp(),
  };
  if (comment !== undefined) rejectionUpdate.reviewComment = comment;
  if (sanitizedColumnReview !== undefined) rejectionUpdate.columnReviewData = sanitizedColumnReview;
  batch.update(doc(db, 'tasks', rejectionTaskId, 'rows', rowId), rejectionUpdate);

  const originalUpdate: Record<string, unknown> = {
    reviewStatus: status,
    updatedAt: serverTimestamp(),
  };
  if (comment !== undefined) originalUpdate.reviewComment = comment;
  if (sanitizedColumnReview !== undefined) originalUpdate.columnReviewData = sanitizedColumnReview;
  if (status === 'confirmed') {
    originalUpdate.workerStatus = 'completed';
  }
  batch.update(doc(db, 'tasks', originalTaskId, 'rows', sourceRowId), originalUpdate);

  await batch.commit();
}
