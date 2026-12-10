/** A named operation to execute in a `TaskQueue`. */
export class TaskQueueTask {
  /** Creates a queue entry from a title and an action. */
  public constructor(
    /** Title shown in queue state and logs. */
    public readonly title: string,

    /** Operation executed when this task reaches the front of the queue. */
    public readonly action: () => Promise<void> | void,
  ) {}
}
