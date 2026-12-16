export interface Note {
  id: string;
  content: string;
  /** `YYYY-MM-DD` when written for one day in the planner. */
  date?: string;
  /** ISO string when the note has been dealt with; absent while it is open. */
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotePayload {
  content: string;
  date?: string;
}

export interface UpdateNotePayload {
  archived: boolean;
}
