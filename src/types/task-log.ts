export interface TaskLog {
  id: string;
  taskId: string;
  userId: string;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ToggleTaskLogPayload {
  taskId: string;
  /** YYYY-MM-DD */
  date: string;
  /** The state wanted; without it the log is flipped. */
  done?: boolean;
  note?: string;
}
