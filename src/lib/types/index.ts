// ============================================================
// NLP GT Tool - TypeScript Type Definitions
// ============================================================

import { Timestamp } from 'firebase/firestore';

// --- User ---
export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  createdAt: Timestamp;
}

// --- Role ---
export type Role = 'admin' | 'reviewer' | 'worker';

export interface GroupMember {
  uid: string;
  email: string;
  displayName: string;
  roles: Role[];
}

// --- Group ---
export interface Group {
  id: string;
  name: string;
  adminUid: string;
  members: GroupMember[];
  inviteCode: string;
  createdAt: Timestamp;
}

// --- Task Column Config ---
export type WriteInputType = 'text' | 'radio' | 'dropdown';

export interface WriteConfig {
  type: WriteInputType;
  options?: string[];
  minCharLimit?: number;
  charLimit?: number;
  minWordLimit?: number;
  wordLimit?: number;
}

export type ColumnMode = 'hidden' | 'read' | 'write';

export interface ColumnConfig {
  name: string;
  mode: ColumnMode;
  writeConfig?: WriteConfig;
}

// --- Task ---
export type TaskStatus = 'active' | 'completed' | 'under_review' | 'approved';

export interface Task {
  id: string;
  groupId: string;
  name: string;
  description?: string;
  csvFileName: string;
  columns: ColumnConfig[];
  workerUid: string;
  reviewerUid?: string;
  totalRows: number;
  status: TaskStatus;
  createdBy: string;
  createdAt: Timestamp;
  /** Rejection task → references original task ID */
  parentTaskId?: string;
  /** true when this task is a rejection collection task */
  isRejectionTask?: boolean;
  /** false = "I can't do" skip button is hidden for workers (default: true) */
  allowSkip?: boolean;
  /** true = render Read/Write sections alternating in column order; false/undefined = legacy grouped layout */
  alternatingMode?: boolean;
}

// --- Row ---
export type WorkerStatus = 'pending' | 'completed' | 'passed';
export type ReviewStatus = 'pending' | 'confirmed' | 'rejected';

export interface ColumnReviewEntry {
  status: 'confirmed' | 'rejected';
  comment?: string;
}

export interface TaskRow {
  id: string;
  index: number;
  readData: Record<string, string>;
  writeData: Record<string, string>;
  workerStatus: WorkerStatus;
  reviewStatus: ReviewStatus;
  reviewComment?: string;
  columnReviewData?: Record<string, ColumnReviewEntry>;
  updatedAt: Timestamp;
  /** Rejection task row → references original row ID in parent task */
  sourceRowId?: string;
}

// --- Progress Stats ---
export interface TaskProgress {
  totalRows: number;
  completedRows: number;
  passedRows: number;
  pendingRows: number;
  confirmedRows: number;
  rejectedRows: number;
  pendingReviewRows: number;
}

// --- User's role info across groups ---
export interface UserRoleInfo {
  groups: {
    groupId: string;
    groupName: string;
    roles: Role[];
  }[];
  allRoles: Role[];  // All roles the user has (duplicates removed)
}

// --- Firebase Error Messages ---
export const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'This email address is already in use.',
  'auth/invalid-email': 'Invalid email address.',
  'auth/operation-not-allowed': 'This login method is not currently allowed.',
  'auth/weak-password': 'Password is too weak. Please enter at least 6 characters.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/user-not-found': 'Email address not registered.',
  'auth/wrong-password': 'Password is incorrect.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/popup-closed-by-user': 'Login popup was closed. Please try again.',
  'auth/network-request-failed': 'Network error occurred. Please check your internet connection.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/requires-recent-login': 'Please log in again for security.',
  'auth/account-exists-with-different-credential': 'This email is already registered with a different method.',
  'auth/credential-already-in-use': 'This credential is already in use by another account.',
  'auth/cancelled-popup-request': 'Login request was cancelled.',
};

export function getFirebaseErrorMessage(errorCode: string): string {
  return FIREBASE_ERROR_MESSAGES[errorCode] || `An unknown error occurred. (${errorCode})`;
}
