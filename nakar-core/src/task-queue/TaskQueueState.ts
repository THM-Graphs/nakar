/** Titles of the tasks currently pending or running. */
export interface TaskQueueState {
  /** Titles of pending tasks in queue order. */
  pending: string[];

  /** Title of the running task, or `null` when idle. */
  active: string | null;
}
