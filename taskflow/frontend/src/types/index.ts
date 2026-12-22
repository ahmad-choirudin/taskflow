export type Role = 'owner' | 'admin' | 'member';
export interface User { id: string; name: string; email: string }
export interface Workspace { id: string; name: string; role: Role }
export interface Member extends User { role: Role }
export interface Project { id: string; name: string; description: string }

export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export interface Task {
  id: string; columnId: string; title: string; description: string;
  priority: Priority; assigneeId: string | null;
  dueAt: string | null; remindAt: string | null;
}
export interface Column { id: string; name: string; isDone: boolean; tasks: Task[] }
export interface Board extends Project { columns: Column[] }

export interface Activity { id: string; message: string; createdAt: string; userName: string | null }
export interface TaskDetail {
  comments: { id: string; body: string; userId: string; userName: string | null; createdAt: string }[];
  attachments: { id: string; name: string; size: number; userId: string }[];
  activity: Activity[];
}

export interface Count { label: string; count: number }
export interface Summary {
  total: number; done: number; overdue: number;
  byColumn: Count[]; byPriority: Count[]; byAssignee: Count[];
}
