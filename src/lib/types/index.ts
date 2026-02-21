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
}

// --- Row ---
export type WorkerStatus = 'pending' | 'completed' | 'passed';
export type ReviewStatus = 'pending' | 'confirmed' | 'rejected';

export interface TaskRow {
  id: string;
  index: number;
  readData: Record<string, string>;
  writeData: Record<string, string>;
  workerStatus: WorkerStatus;
  reviewStatus: ReviewStatus;
  reviewComment?: string;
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
  allRoles: Role[];  // 사용자가 가진 모든 역할 (중복 제거)
}

// --- Firebase Error Messages (Korean) ---
export const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': '이미 사용 중인 이메일 주소입니다.',
  'auth/invalid-email': '유효하지 않은 이메일 주소입니다.',
  'auth/operation-not-allowed': '이 로그인 방식은 현재 허용되지 않습니다.',
  'auth/weak-password': '비밀번호가 너무 약합니다. 6자 이상 입력해주세요.',
  'auth/user-disabled': '이 계정은 비활성화되었습니다.',
  'auth/user-not-found': '등록되지 않은 이메일 주소입니다.',
  'auth/wrong-password': '비밀번호가 올바르지 않습니다.',
  'auth/too-many-requests': '너무 많은 시도가 있었습니다. 잠시 후 다시 시도해주세요.',
  'auth/popup-closed-by-user': '로그인 팝업이 닫혔습니다. 다시 시도해주세요.',
  'auth/network-request-failed': '네트워크 오류가 발생했습니다. 인터넷 연결을 확인해주세요.',
  'auth/invalid-credential': '이메일 또는 비밀번호가 올바르지 않습니다.',
  'auth/requires-recent-login': '보안을 위해 다시 로그인해주세요.',
  'auth/account-exists-with-different-credential': '이미 다른 방식으로 가입된 이메일입니다.',
  'auth/credential-already-in-use': '이 인증 정보는 이미 다른 계정에서 사용 중입니다.',
  'auth/cancelled-popup-request': '로그인 요청이 취소되었습니다.',
};

export function getFirebaseErrorMessage(errorCode: string): string {
  return FIREBASE_ERROR_MESSAGES[errorCode] || `알 수 없는 오류가 발생했습니다. (${errorCode})`;
}
