import { DatabaseGraphSource } from '../database/DatabaseGraphSource';
import { applyNodeLinks } from '../database/NodeLinks';
import type {
  DatabaseSearchCapabilities,
  ExpansionPreview,
} from '../database/DatabaseSearch';
import type { DatabaseSource } from '../database/DatabaseSource';
import { InvalidStateError } from '../error/InvalidStateError';
import { NotFoundError } from '../error/NotFoundError';
import { ConflictError } from '../error/ConflictError';
import { InvalidDataError } from '../error/InvalidDataError';
import { ForbiddenError } from '../error/ForbiddenError';
import { DataRecord } from '../map/DataRecord';
import { UndoWrapper } from '../undo/UndoWrapper';
import { SMap } from '../map/Map';
import { SSet } from '../set/Set';
import type { UndoWrapperInfo } from '../undo/UndoWrapperInfo';
import type { CanvasData } from './CanvasData';
import type { RenderedCanvasData } from './RenderedCanvasData';
import { RenderedCanvas } from './RenderedCanvas';
import type { CanvasReference } from './CanvasReference';
import type { GraphData } from '../graph/GraphData';
import type { NodeData } from '../graph/NodeData';
import type { Position } from '../graph/Position';
import type { ScenarioGroupData } from '../scenario/ScenarioGroupData';
import type { UserData } from '../users/UserData';
import type { Delegates } from './Delegates';
import type { PhysicsWorkerListener } from '../physics/PhysicsWorkerListener';
import type { CanvasAction } from '../actions/CanvasAction';
import { CanvasActionContext } from '../actions/CanvasActionContext';
import { Graph } from '../graph/Graph';
import { Histogram } from '../graph/Histogram';
import type { HistogramData } from '../graph/HistogramData';
import { CanvasViewSettings } from '../view-settings/CanvasViewSettings';
import type { User } from '../users/User';
import { CanvasChangedEvent } from '../events/CanvasChangedEvent';
import { CanvasErrorEvent } from '../events/CanvasErrorEvent';
import { CanvasLifecycleEvent } from '../events/CanvasLifecycleEvent';
import { CanvasLimitEvent } from '../events/CanvasLimitEvent';
import { CanvasPhysicsEvent } from '../events/CanvasPhysicsEvent';
import { CanvasPresenceEvent } from '../events/CanvasPresenceEvent';
import { CanvasProgressEvent } from '../events/CanvasProgressEvent';
import type { CanvasEvent } from '../events/CanvasEvent';
import { PhysicsWorker } from '../physics/PhysicsWorker';
import type { WorkerEvent } from '../physics/WorkerEvent';
import { UnlockAllCanvasNodesAction } from '../actions/UnlockAllCanvasNodesAction';

/**
 * Owns an isolated canvas, serializes authorized canvas actions, processes independent interactions and delegates persistence, events and worker transport to the host.
 */
export class Canvas implements PhysicsWorkerListener {
  /**
   * Bounded graph undo and redo history.
   */
  private readonly _history: UndoWrapper<GraphData> =
    new UndoWrapper<GraphData>(
      new Graph().toData(),
      (data: GraphData): GraphData => structuredClone(data),
      { maximumStackSize: 10 },
    );

  /**
   * Referenced visualization configuration.
   */
  private _settings: CanvasViewSettings = new CanvasViewSettings();

  /**
   * Registered session identities mapped to their user models.
   */
  private readonly _users: SMap<string, UserData> = new SMap<
    string,
    UserData
  >();

  /** Pending joins that session removal can invalidate while authorization awaits the host. */
  private readonly _joiningUsers: SSet<UserData> = new SSet<UserData>();

  /**
   * Node identities mapped to the sessions currently holding them.
   */
  private readonly _grabs: SMap<string, SSet<string>> = new SMap<
    string,
    SSet<string>
  >();

  /** Nodes touched by interactions since the active action took its draft snapshot. */
  private readonly _interactedNodeIds: SSet<string> = new SSet<string>();

  /**
   * Owned worker controller or platform-specific test worker.
   */
  private readonly _worker: PhysicsWorker;

  /**
   * Current canvas lifecycle state.
   */
  private _state:
    'new' | 'starting' | 'ready' | 'closing' | 'destroyed' | 'failed' = 'new';

  /**
   * Settled queue tail used to serialize subsequent operations.
   */
  private _tail: Promise<void> = Promise.resolve();

  /**
   * Shared promise for an in-progress worker startup.
   */
  private _start: Promise<void> | null = null;

  /**
   * Shared promise for idempotent asynchronous destruction.
   */
  private _destroy: Promise<void> | null = null;

  /**
   * Queued actions and active interactions that keep the canvas busy.
   */
  private _pending: number = 0;

  /** Title restored from storage or set by a committed action. */
  private _title: string | null | undefined;

  /**
   * Whether idle shutdown has already been requested from the owner.
   */
  private _idleShutdownRequested: boolean = false;

  /**
   * Handle of the currently scheduled idle shutdown timer.
   */
  private _shutdown: {
    /**
     * Opaque timer handle owned by the runtime delegate.
     */
    handle: unknown;
  } | null = null;

  /**
   * Token invalidating callbacks from cancelled idle shutdown timers.
   */
  private _shutdownGeneration: number = 0;

  /** Revision of the latest persistent mutation. */
  private _revision: number = 0;

  /** Latest revision acknowledged by the storage delegate. */
  private _savedRevision: number = 0;

  /** Pending automatic save deadline, owned by the runtime delegate. */
  private _saveTimer: {
    /** Opaque timer identity returned by the runtime delegate. */
    handle: unknown;
  } | null = null;

  /** Generation used to fence cancelled save callbacks. */
  private _saveGeneration: number = 0;

  /** Whether an automatic save is queued or awaiting storage. */
  private _autosavePending: boolean = false;

  /**
   * Bounded list of failures thrown synchronously by event observers.
   */
  private readonly _observerErrors: unknown[] = [];

  /**
   * Retains the canvas identity and host delegates and creates an initially empty canvas with an owned worker controller.
   * @param _reference - Identity and initial title of the canvas.
   * @param _delegates - Host implementations of the external canvas boundaries.
   */
  public constructor(
    private readonly _reference: CanvasReference,
    private readonly _delegates: Delegates,
  ) {
    this._worker = new PhysicsWorker(_delegates.worker, this);
  }

  /** Returns the current title, falling back to the initial reference for older snapshots. */
  public get title(): string | null {
    return this._title === undefined ? this._reference.title : this._title;
  }

  /**
   * Returns the current canvas lifecycle state.
   * @returns The current canvas lifecycle state.
   */
  public get state(): string {
    return this._state;
  }

  /**
   * Returns a detached summary of available undo and redo operations.
   * @returns A detached summary of available undo and redo operations.
   */
  public get history(): UndoWrapperInfo {
    return this._history.info;
  }

  /**
   * Returns a copy of the bounded list of failures thrown by event observers.
   * @returns A copy of the bounded list of failures thrown by event observers.
   */
  public get observerErrors(): readonly unknown[] {
    return [...this._observerErrors];
  }

  /**
   * Returns a deep snapshot that callers can modify without mutating the referenced data.
   * @returns A deep snapshot that callers can modify without mutating the referenced data.
   */
  public toData(): CanvasData {
    return {
      ...(this._title === undefined ? {} : { title: this._title }),
      graph: structuredClone(this._history.current),
      viewSettings: this._settings.toData(),
    };
  }

  /**
   * Returns an authorized canvas snapshot after checking current access.
   * @param user - Trusted identity requesting the operation.
   * @returns A detached graph and view-settings snapshot visible to the requesting identity.
   */
  public read(user: User): Promise<CanvasData> {
    return this._enqueue('Read canvas', async (): Promise<CanvasData> => {
      await this._access(user);
      const snapshot: CanvasData = this.toData();
      this._applyConfiguredLinks(
        snapshot.graph.nodes,
        await this._getSources(),
      );
      return snapshot;
    });
  }

  /**
   * Returns the authorized graph snapshot with derived renderer and inspector values.
   * @param user - Trusted identity requesting the operation.
   */
  public async getRenderedData(user: User): Promise<RenderedCanvasData> {
    return new RenderedCanvas(await this.read(user)).toData();
  }

  /**
   * Returns a histogram of the authorized graph snapshot.
   * @param user - Trusted identity requesting the operation.
   * @returns Histogram groups and element IDs computed from the authorized snapshot.
   */
  public async getHistogram(user: User): Promise<HistogramData> {
    const data: CanvasData = await this.read(user);
    return new Histogram(
      data.graph,
      new CanvasViewSettings(data.viewSettings),
    ).toData();
  }

  /** Searches a canvas source without changing the canvas graph. */
  public search(
    user: User,
    sourceId: string,
    term: string,
  ): Promise<NodeData[]> {
    return this._enqueue('Search database', async (): Promise<NodeData[]> => {
      await this._access(user);
      return await DatabaseGraphSource.search(
        await this._requireSource(sourceId),
        term,
        this._delegates.source,
        this._delegates.runtime,
      );
    });
  }

  /** Returns the search modes and indexed properties offered by a canvas source. */
  public getSearchCapabilities(
    user: User,
    sourceId: string,
  ): Promise<DatabaseSearchCapabilities> {
    return this._enqueue(
      'Read search capabilities',
      async (): Promise<DatabaseSearchCapabilities> => {
        await this._access(user);
        return await DatabaseGraphSource.forSource(
          await this._requireSource(sourceId),
          this._delegates.source,
          this._delegates.runtime,
        ).getSearchCapabilities();
      },
    );
  }

  /** Counts available expansion labels and relationship types without adding nodes. */
  public expandNodePreview(
    user: User,
    nodeId: string,
  ): Promise<ExpansionPreview> {
    return this._enqueue(
      'Preview node expansion',
      async (): Promise<ExpansionPreview> => {
        await this._access(user);
        const node: NodeData | undefined = this._history.current.nodes.find(
          (entry: NodeData): boolean => entry.id === nodeId,
        );
        if (node === undefined) {
          throw new NotFoundError('Node does not belong to the canvas.');
        }
        return await DatabaseGraphSource.forSource(
          await this._requireSource(node.sourceId),
          this._delegates.source,
          this._delegates.runtime,
        ).expandNodePreview(
          node.compressed.length === 0 ? [node.nativeId] : node.compressed,
        );
      },
    );
  }

  /**
   * Returns detached presence data for the registered sessions.
   * @returns Detached presence snapshots of all registered sessions.
   */
  public getActiveUsers(): UserData[] {
    return this._users
      .toValueArray()
      .map((user: UserData): UserData => structuredClone(user));
  }

  /**
   * Loads the canvas and derived data, initializes its history and starts the owned physics worker.
   * @returns A promise that settles when the operation completes.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  public bootstrap(): Promise<void> {
    if (
      this._state === 'destroyed' ||
      this._state === 'closing' ||
      this._state === 'failed'
    ) {
      return Promise.reject(new InvalidStateError('Canvas cannot be started.'));
    }
    if (this._start !== null) {
      return this._start;
    }
    if (this._state !== 'new') {
      return Promise.reject(new InvalidStateError('Canvas cannot be started.'));
    }
    this._state = 'starting';
    this._start = (async (): Promise<void> => {
      try {
        const data: CanvasData | null = await this._delegates.storage.load(
          this._reference.id,
        );
        if (data !== null) {
          const settings: CanvasViewSettings = new CanvasViewSettings(
            structuredClone(data.viewSettings),
          );
          settings.validate();
          const context: CanvasActionContext = new CanvasActionContext(
            structuredClone(data),
            this._reference.id,
            await this._getSources(),
            this._delegates,
          );
          await this._postProcess(context);
          this._history.reset(context.finish().graph);
          this._settings = settings;
          this._title = data.title;
        }
        await this._worker.start();
        this._state = this._destroy === null ? 'ready' : 'closing';
        this._syncWorker();
        this._emit(new CanvasLifecycleEvent(this._reference.id, 'ready'));
      } catch (error: unknown) {
        this._state = 'failed';
        await this._worker.destroy();
        this._emit(new CanvasErrorEvent(this._reference.id, error));
        throw error;
      }
    })();
    return this._start;
  }

  /**
   * Serializes an authorized action, commits its completed draft and emits the corresponding changes.
   * @param user - Trusted identity requesting the operation.
   * @param action - Polymorphic canvas action or transaction callback to execute.
   * @returns A promise that settles when the operation completes.
   */
  public execute(user: User, action: CanvasAction): Promise<void> {
    return Promise.all(
      action.actions.map((operation: CanvasAction): Promise<void> =>
        this._executeAction(user, operation),
      ),
    ).then((): void => undefined);
  }

  /**
   * Restores the previous graph history entry, updates derived data and saves the published state.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   */
  public undo(user: User): Promise<void> {
    return this._restore(user, 'undo');
  }

  /**
   * Restores the next graph history entry, updates derived data and saves the published state.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   */
  public redo(user: User): Promise<void> {
    return this._restore(user, 'redo');
  }

  /**
   * Persists the current canvas snapshot after checking the caller’s access.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   */
  public saveGraph(user: User): Promise<void> {
    return this._enqueue('Save graph', async (): Promise<void> => {
      await this._access(user);
      await this._save();
    });
  }

  /**
   * Unlocks the graph and requests a long physics run.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   */
  public relayout(user: User): Promise<void> {
    return this._enqueue('Relayout', async (): Promise<void> => {
      await this._access(user);
      this._worker.run('long');
    });
  }

  /**
   * Unlocks every canvas node and requests a short physics run.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   */
  public unlockAllNodes(user: User): Promise<void> {
    // Resolve IDs inside the queue, so preceding graph actions are visible.
    return this.execute(user, new UnlockAllCanvasNodesAction(this._grabs));
  }

  /**
   * Registers an authorized session or updates its presence and cancels pending idle shutdown.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  public addUser(user: User): Promise<void> {
    const data: UserData = user.toData();
    this._joiningUsers.add(data);
    return this._interact(user, (): void => {
      if (!this._joiningUsers.has(data)) {
        throw new InvalidStateError('Session left while joining the canvas.');
      }
      const existing: UserData | undefined = this._users.get(data.sessionId);
      if (existing !== undefined && existing.id !== data.id) {
        throw new ConflictError('Session belongs to another user.');
      }
      if (existing === undefined) {
        this._users.set(data.sessionId, data);
        this._emit(
          new CanvasPresenceEvent(
            this._reference.id,
            'joined',
            structuredClone(data),
          ),
        );
      }
    }).finally((): void => {
      this._joiningUsers.delete(data);
    });
  }

  /**
   * Removes a session and its grabs, then schedules idle shutdown when no users remain.
   * @param sessionId - Registered session identity.
   * @returns A promise that settles when the operation completes.
   */
  public removeUser(sessionId: string): Promise<void> {
    return this._interact(null, (): void => {
      for (const joining of this._joiningUsers) {
        if (joining.sessionId === sessionId) {
          this._joiningUsers.delete(joining);
        }
      }
      const user: UserData | undefined = this._users.get(sessionId);
      if (user !== undefined) {
        this._users.delete(sessionId);
        const locks: Record<string, boolean> = DataRecord.empty<boolean>();
        for (const [id, grabs] of this._grabs) {
          if (!grabs.has(sessionId)) {
            continue;
          }
          grabs.delete(sessionId);
          this._interactedNodeIds.add(id);
          const node: NodeData | undefined = this._history.current.nodes.find(
            (entry: NodeData): boolean => entry.id === id,
          );
          if (node !== undefined) {
            locks[id] = node.locked || grabs.size > 0;
          }
        }
        this._updateWorker({}, locks);
        this._emit(
          new CanvasPresenceEvent(
            this._reference.id,
            'left',
            structuredClone(user),
          ),
        );
      }
      if (this._users.size === 0) {
        this.scheduleShutdown();
      }
    });
  }

  /**
   * Validates and updates a registered user’s cursor position.
   * @param user - Trusted identity requesting the operation.
   * @param position - New finite canvas coordinates.
   * @returns A promise that settles when the operation completes.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  public setCursorPosition(
    user: User,
    position: Position | null,
  ): Promise<void> {
    return this._interact(user, (): void => {
      const session: UserData = this._session(user);
      if (
        position !== null &&
        (!Number.isFinite(position.x) || !Number.isFinite(position.y))
      ) {
        throw new InvalidDataError('Cursor must be finite.');
      }
      session.position = structuredClone(position);
      this._emit(
        new CanvasPresenceEvent(
          this._reference.id,
          'cursor',
          structuredClone(session),
        ),
      );
    });
  }

  /**
   * Registers this authorized session as a node grabber; multiple sessions may hold the same node.
   * @param user - Trusted identity requesting the operation.
   * @param nodeId - Canonical identity of the selected node.
   * @returns A promise that settles when the operation completes.
   */
  public grabNode(user: User, nodeId: string): Promise<void> {
    return this._interact(user, (): void => {
      const session: UserData = this._session(user);
      new Graph(this._history.current).getNode(nodeId);
      this._grabs.set(
        nodeId,
        (this._grabs.get(nodeId) ?? new SSet()).byAdding(session.sessionId),
      );
      this._interactedNodeIds.add(nodeId);
      this._updateWorker({}, { [nodeId]: true });
    });
  }

  /**
   * Moves nodes grabbed by the requesting session and updates the worker revision.
   * @param user - Trusted identity requesting the operation.
   * @param positions - New positions indexed by canonical node identity.
   * @returns A promise that settles when the operation completes.
   */
  public moveNodes(
    user: User,
    positions: readonly {
      /**
       * Canonical identity of this domain object.
       */
      id: string;

      /**
       * Position in canvas coordinates; null means that no cursor position is available.
       */
      position: Position;
    }[],
  ): Promise<void> {
    return this._interact(user, (): void => {
      const session: UserData = this._session(user);
      const updates: Record<string, Position> = DataRecord.empty<Position>();
      const locks: Record<string, boolean> = DataRecord.empty<boolean>();
      for (const node of positions) {
        if (!(this._grabs.get(node.id)?.has(session.sessionId) ?? false)) {
          continue;
        }
        if (
          !Number.isFinite(node.position.x) ||
          !Number.isFinite(node.position.y)
        ) {
          throw new InvalidDataError('Positions must be finite.');
        }
        const target: NodeData | undefined = this._history.current.nodes.find(
          (entry: NodeData): boolean => entry.id === node.id,
        );
        if (
          target !== undefined &&
          (!target.locked ||
            target.position.x !== node.position.x ||
            target.position.y !== node.position.y)
        ) {
          updates[node.id] = { ...node.position };
          locks[node.id] = true;
        }
      }
      if (Object.keys(updates).length === 0) {
        return;
      }
      // Dragging does not create an undo entry for every pointer event.
      for (const node of this._history.current.nodes) {
        if (Object.hasOwn(updates, node.id)) {
          node.position = { ...updates[node.id] };
          node.locked = true;
          this._interactedNodeIds.add(node.id);
        }
      }
      this._updateWorker(updates, locks, 'short');
      this._emit(
        new CanvasChangedEvent(this._reference.id, ['positions', 'locks']),
      );
    });
  }

  /**
   * Applies the final position, releases the session’s node grab and updates physics.
   * @param user - Trusted identity requesting the operation.
   * @param nodeId - Canonical identity of the selected node.
   * @param position - New finite canvas coordinates.
   * @returns A promise that settles when the operation completes.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  public ungrabNode(
    user: User,
    nodeId: string,
    position: Position,
  ): Promise<void> {
    return this._interact(user, (): void => {
      const session: UserData = this._session(user);
      const grabs: SSet<string> | undefined = this._grabs.get(nodeId);
      if (!(grabs?.has(session.sessionId) ?? false)) {
        throw new ForbiddenError('Node was not grabbed by this session.');
      }
      const node: ReturnType<Graph['getNode']> = new Graph(
        this._history.current,
      ).getNode(nodeId);
      const previous: Position = node.toData().position;
      node.move(position);
      grabs?.delete(session.sessionId);
      this._interactedNodeIds.add(nodeId);
      this._updateWorker(
        { [nodeId]: position },
        { [nodeId]: node.toData().locked || (grabs?.size ?? 0) > 0 },
      );
      this._emit(
        new CanvasChangedEvent(this._reference.id, ['positions', 'locks']),
        previous.x !== position.x || previous.y !== position.y,
      );
    });
  }

  /**
   * Reloads graph-relevant notes and publishes a notes change after checking access.
   * @param user - Trusted identity requesting the operation.
   * @returns A promise that settles when the operation completes.
   */
  public refreshNotes(user: User): Promise<void> {
    return this._enqueue('Refresh notes', async (): Promise<void> => {
      await this._access(user);
      const context: CanvasActionContext = new CanvasActionContext(
        this.toData(),
        this._reference.id,
        [],
        this._delegates,
      );
      await this._loadNotes(context);
      await this._access(user);
      this._history.current.notes = structuredClone(context.data.graph.notes);
      for (const node of this._history.current.nodes) {
        const updated: NodeData | undefined = context.data.graph.nodes.find(
          (entry: NodeData): boolean => entry.id === node.id,
        );
        node.noteIds = updated?.noteIds ?? [];
      }
      this._updatePhysics();
      this._emit(
        new CanvasChangedEvent(this._reference.id, ['graph', 'notes']),
      );
    });
  }

  /**
   * Schedules one idle shutdown request when the canvas is ready and has no registered sessions.
   */
  public scheduleShutdown(): void {
    this._idleShutdownRequested = true;
    if (this._state !== 'ready' || this._pending > 0 || this._users.size > 0) {
      return;
    }
    this._cancelShutdownTimer();
    const generation: number = this._shutdownGeneration;
    this._shutdown = {
      handle: this._delegates.runtime.schedule((): void => {
        if (
          generation === this._shutdownGeneration &&
          this._state === 'ready' &&
          this._pending === 0 &&
          this._users.size === 0
        ) {
          this._shutdown = null;
          this._emit(
            new CanvasLifecycleEvent(this._reference.id, 'shouldShutdown'),
          );
        }
      }, 10_000),
    };
  }

  /**
   * Cancels a pending idle shutdown unless the canvas has already been closed or destroyed.
   */
  public cancelShutdown(): void {
    this._idleShutdownRequested = false;
    this._cancelShutdownTimer();
  }

  /**
   * Drains queued work, stops the worker, optionally saves the final state and completes destruction idempotently.
   * @param saveGraph - Whether destruction persists the final canvas snapshot.
   * @returns A promise that settles when the operation completes.
   */
  public destroy(saveGraph: boolean = true): Promise<void> {
    if (this._destroy !== null) {
      return this._destroy;
    }
    const starting: Promise<void> | null = this._start;
    this.cancelShutdown();
    this._cancelSaveTimer();
    const shouldSave: boolean =
      this._state === 'ready' || this._state === 'starting';
    this._state = 'closing';
    this._destroy = (async (): Promise<void> => {
      try {
        await starting;
        await this._tail;
        // Freeze incoming positions before taking the final persistence snapshot.
        await this._worker.destroy();
        if (saveGraph && shouldSave) {
          await this._save();
        }
      } finally {
        try {
          await this._worker.destroy();
        } finally {
          this._state = 'destroyed';
          this._users.clear();
          this._joiningUsers.clear();
          this._grabs.clear();
          this._interactedNodeIds.clear();
          this._emit(new CanvasLifecycleEvent(this._reference.id, 'destroyed'));
        }
      }
    })();
    return this._destroy;
  }

  /**
   * Processes accepted worker events while the canvas is ready or closing; the worker controller fences stale revisions.
   * @param event - Domain or worker event to process.
   */
  public onMessage(event: WorkerEvent): void {
    if (this._state !== 'ready' && this._state !== 'closing') {
      return;
    }
    if (event.type === 'error') {
      this.onError(new Error(event.error));
    } else if (event.type === 'stopped') {
      this._emit(
        new CanvasLifecycleEvent(this._reference.id, 'physicsStopped'),
      );
    } else {
      const applied: Record<string, Position> = DataRecord.empty<Position>();
      let changed: boolean = false;
      for (const node of this._history.current.nodes) {
        const position: Position | undefined = event.positions[node.id];
        if (
          Object.hasOwn(event.positions, node.id) &&
          !node.locked &&
          (this._grabs.get(node.id)?.size ?? 0) === 0 &&
          Number.isFinite(position.x) &&
          Number.isFinite(position.y)
        ) {
          changed ||=
            node.position.x !== position.x || node.position.y !== position.y;
          node.position = { ...position };
          applied[node.id] = { ...position };
        }
      }
      if (changed) {
        this._requestSave();
      }
      this._emit(
        new CanvasPhysicsEvent(
          this._reference.id,
          applied,
          structuredClone(event.performance),
        ),
      );
    }
  }

  /**
   * Publishes a worker error without invalidating an already committed canvas mutation.
   * @param error - Failure received from the worker or operation.
   */
  public onError(error: unknown): void {
    this._emit(new CanvasErrorEvent(this._reference.id, error));
  }

  /**
   * Commits one queued action after validating its isolated draft and retaining newer live positions.
   * @param user - Trusted identity requesting the operation.
   * @param action - Single independently committed canvas operation.
   * @returns Completion of this operation.
   */
  private _executeAction(user: User, action: CanvasAction): Promise<void> {
    return this._enqueue(action.title, async (): Promise<void> => {
      await this._access(user);
      this._interactedNodeIds.clear();
      const context: CanvasActionContext = new CanvasActionContext(
        this.toData(),
        this._reference.id,
        await this._getSources(),
        this._delegates,
        this._grabs
          .filter((sessions: SSet<string>): boolean => sessions.size > 0)
          .toKeyArray(),
        this._history.current.nodes,
      );
      await action.apply(context);
      if (action.postProcess) {
        await this._postProcess(context);
      }
      await this._access(user);
      context.preservePositions(
        this._history.current.nodes,
        this._interactedNodeIds.toArray(),
      );
      const next: CanvasData = context.finish();
      const previous: CanvasData = this.toData();
      const changed: boolean =
        JSON.stringify(previous) !== JSON.stringify(next);
      // Commit once, after the asynchronous draft and authorization checks succeeded.
      if (action.history) {
        this._history.transaction(action.title, (): GraphData => next.graph);
      } else {
        Object.assign(this._history.current, next.graph);
      }
      this._settings = new CanvasViewSettings(next.viewSettings);
      this._title = next.title;
      this._pruneGrabs();
      if (action.postProcess) {
        this._updatePhysics(action.physics);
      } else {
        const positions: Record<string, Position> =
          DataRecord.empty<Position>();
        const locks: Record<string, boolean> = DataRecord.empty<boolean>();
        for (const node of next.graph.nodes) {
          const original: NodeData | undefined = previous.graph.nodes.find(
            (entry: NodeData): boolean => entry.id === node.id,
          );
          if (original !== undefined) {
            if (
              original.position.x !== node.position.x ||
              original.position.y !== node.position.y
            ) {
              positions[node.id] = { ...node.position };
            }
            if (original.locked !== node.locked) {
              locks[node.id] =
                node.locked || (this._grabs.get(node.id)?.size ?? 0) > 0;
            }
          }
        }
        this._updateWorker(positions, locks, action.physics);
      }
      this._emit(
        new CanvasChangedEvent(this._reference.id, [
          'graph',
          'metadata',
          'table',
          'notes',
          'viewSettings',
          'histogram',
        ]),
        changed,
      );
      for (const count of context.limits) {
        this._emit(new CanvasLimitEvent(this._reference.id, count));
      }
    });
  }

  /**
   * Invalidates queued shutdown callbacks and cancels the currently scheduled timer.
   */
  private _cancelShutdownTimer(): void {
    this._shutdownGeneration += 1;
    if (this._shutdown !== null) {
      this._delegates.runtime.cancel(this._shutdown.handle);
      this._shutdown = null;
    }
  }

  /**
   * Processes presence and drag interactions independently of queued canvas actions.
   * Authorization may await the host; the state is checked again before synchronously mutating live data.
   * Interactions contribute to idle detection without publishing action progress.
   * @param user - Identity whose current access must be checked, or null for host-driven session removal.
   * @param action - Synchronous live-state mutation to perform after validation.
   * @returns Completion of the interaction, independently of the action queue.
   */
  private async _interact(
    user: User | null,
    action: () => void,
  ): Promise<void> {
    if (this._state !== 'ready') {
      throw new InvalidStateError('Canvas is not ready.');
    }
    this._cancelShutdownTimer();
    this._pending += 1;
    try {
      if (user !== null) {
        await this._access(user);
      }
      if (this.state !== 'ready') {
        throw new InvalidStateError('Canvas is not ready.');
      }
      action();
    } catch (error: unknown) {
      if (this.state !== 'destroyed') {
        this.onError(error);
      }
      throw error;
    } finally {
      this._pending -= 1;
      if (
        this._idleShutdownRequested &&
        this._pending === 0 &&
        this._users.size === 0
      ) {
        this.scheduleShutdown();
      }
    }
  }

  /**
   * Serializes work after prior operations and rejects requests once shutdown has begun.
   * @typeParam T - Value or result type preserved by this operation.
   * @param title - Display title to assign.
   * @param action - Polymorphic canvas action or transaction callback to execute.
   * @returns The callback result after preceding queued operations settle.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  private _enqueue<T>(title: string, action: () => Promise<T>): Promise<T> {
    if (this._state !== 'ready') {
      return Promise.reject(new InvalidStateError('Canvas is not ready.'));
    }
    this._cancelShutdownTimer();
    this._pending += 1;
    const operation: Promise<T> = this._tail.then(async (): Promise<T> => {
      this._emit(
        new CanvasProgressEvent(this._reference.id, title, this._pending - 1),
      );
      try {
        return await action();
      } catch (error: unknown) {
        this.onError(error);
        throw error;
      } finally {
        this._pending -= 1;
        this._emit(
          new CanvasProgressEvent(this._reference.id, null, this._pending),
        );
        if (
          this._idleShutdownRequested &&
          this._pending === 0 &&
          this._users.size === 0
        ) {
          this.scheduleShutdown();
        }
      }
    });
    this._tail = operation.then(
      (): void => undefined,
      (): void => undefined,
    );
    return operation;
  }

  private _access(user: User): Promise<void> {
    return this._delegates.access.requireAccess(
      this._reference.id,
      user.toData(),
    );
  }

  private _getSources(): Promise<DatabaseSource[]> {
    return this._delegates.storage.getSources(this._reference.id);
  }

  private async _requireSource(sourceId: string): Promise<DatabaseSource> {
    const sources: DatabaseSource[] = await this._getSources();
    const source: DatabaseSource | undefined = sources.find(
      (entry: DatabaseSource): boolean => entry.id === sourceId,
    );
    if (source === undefined) {
      throw new ForbiddenError('Graph source is unavailable to this canvas.');
    }
    return source;
  }

  /**
   * Checks that a registered session belongs to the requesting identity.
   * @param user - Trusted identity requesting the operation.
   * @returns The registered user model matching this session and identity.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  private _session(user: User): UserData {
    const data: UserData = user.toData();
    const session: UserData | undefined = this._users.get(data.sessionId);
    if (session?.id !== data.id) {
      throw new ForbiddenError('Unknown user session.');
    }
    return session;
  }

  /**
   * Rebuilds derived graph data, notes and available scenarios for a completed action draft.
   * @param context - Isolated draft and delegates used by this action.
   * @returns A promise that settles when the operation completes.
   */
  private async _postProcess(context: CanvasActionContext): Promise<void> {
    context.graph.removeDanglingEdges();
    context.graph.merge(
      await this._delegates.storage.getMergeRules(this._reference.id),
      (): string => this._delegates.runtime.createId(),
    );
    await this._loadNotes(context);
    this._applyConfiguredLinks(context.data.graph.nodes, context.sources);
    const groups: ScenarioGroupData[] =
      await this._delegates.storage.getScenarioGroups(this._reference.id);
    for (const node of context.data.graph.nodes) {
      node.scenarioGroups = groups
        .map((group: ScenarioGroupData): ScenarioGroupData => ({
          ...structuredClone(group),
          scenarios: group.scenarios.filter(
            (scenario: ScenarioGroupData['scenarios'][number]): boolean =>
              scenario.parameters.some(
                (parameter: GraphData['parameters'][number]): boolean =>
                  Object.hasOwn(node.properties, parameter.identifier) &&
                  (parameter.allowedLabels.length === 0 ||
                    node.labels.some((label: string): boolean =>
                      parameter.allowedLabels.includes(label),
                    )),
              ),
          ),
        }))
        .filter(
          (group: ScenarioGroupData): boolean => group.scenarios.length > 0,
        );
    }
  }

  private _applyConfiguredLinks(
    nodes: NodeData[],
    sources: readonly DatabaseSource[],
  ): void {
    const bySource: SMap<string, NodeData[]> = new SMap<string, NodeData[]>();
    for (const node of nodes) {
      const group: NodeData[] | undefined = bySource.get(node.sourceId);
      if (group === undefined) {
        bySource.set(node.sourceId, [node]);
      } else {
        group.push(node);
      }
    }
    for (const source of sources) {
      const group: NodeData[] | undefined = bySource.get(source.id);
      if (group !== undefined && source.nodeConfigurations !== undefined) {
        applyNodeLinks(group, source.nodeConfigurations);
      }
    }
  }

  /**
   * Reloads note data and node references without modifying graph topology, settings or positions.
   * @param context - Isolated graph used to resolve relevant notes.
   * @returns Completion of note loading.
   */
  private async _loadNotes(context: CanvasActionContext): Promise<void> {
    context.data.graph.notes = structuredClone(
      await this._delegates.storage.getNotes(
        this._reference.id,
        context.graph.toData(),
      ),
    );
    for (const node of context.data.graph.nodes) {
      node.noteIds = context.data.graph.notes
        .filter(
          (note: GraphData['notes'][number]): boolean =>
            note.nodeIds.includes(node.id) ||
            node.compressedIds.some((id: string): boolean =>
              note.nodeIds.includes(id),
            ),
        )
        .map((note: GraphData['notes'][number]): string => note.id);
    }
  }

  /**
   * Restores a history snapshot and republishes derived state and physics.
   * @param user - Trusted identity requesting the operation.
   * @param direction - History direction to restore: undo or redo.
   * @returns A promise that settles when the operation completes.
   */
  private async _restore(
    user: User,
    direction: 'undo' | 'redo',
  ): Promise<void> {
    await this._enqueue(direction, async (): Promise<void> => {
      await this._access(user);
      if (
        direction === 'undo' ? !this.history.canUndo : !this.history.canRedo
      ) {
        return;
      }
      this._history[direction]();
      this._pruneGrabs();
      this._updatePhysics();
      this._emit(
        new CanvasChangedEvent(this._reference.id, [
          'graph',
          'metadata',
          'table',
          'notes',
          'histogram',
        ]),
      );
      await this._save();
    });
  }

  /**
   * Drops grabs referring to nodes removed by the latest graph mutation.
   */
  private _pruneGrabs(): void {
    const ids: string[] = this._history.current.nodes.map(
      (node: NodeData): string => node.id,
    );
    for (const id of this._grabs.keys()) {
      if (!ids.includes(id)) {
        this._grabs.delete(id);
      }
    }
  }

  /**
   * Advances the worker graph revision with the current locks and grabs.
   * @param amount - Requested short or long physics duration policy.
   */
  private _updatePhysics(amount: 'none' | 'short' | 'long' = 'none'): void {
    try {
      this._syncWorker();
      if (amount !== 'none') {
        this._worker.run(amount);
      }
    } catch (error: unknown) {
      this.onError(error);
    }
  }

  /**
   * Publishes position and lock deltas, preserving worker velocities and any active deadline.
   * @param positions - Changed node positions.
   * @param locks - Changed persistent or temporary locks.
   * @param amount - Optional physics duration requested by this interaction.
   */
  private _updateWorker(
    positions: Record<string, Position>,
    locks: Record<string, boolean>,
    amount: 'none' | 'short' | 'long' = 'none',
  ): void {
    try {
      if (Object.keys(positions).length > 0 || Object.keys(locks).length > 0) {
        this._worker.update(positions, locks);
      }
      if (amount !== 'none') {
        this._worker.run(amount);
      }
    } catch (error: unknown) {
      this.onError(error);
    }
  }

  /**
   * Updates the worker and reports transport errors while preserving the committed local state.
   */
  private _syncWorker(): void {
    this._worker.setGraph(
      new Graph(this._history.current).toPhysicalGraph(
        this._settings,
        this._grabs
          .filter((sessions: SSet<string>): boolean => sessions.size > 0)
          .toKeyArray(),
      ),
    );
  }

  /**
   * Persists a detached snapshot and acknowledges only its captured revision.
   * Changes received during storage remain pending; failures retain the dirty revision.
   * @returns A promise that settles when the operation completes.
   */
  private async _save(): Promise<void> {
    this._cancelSaveTimer();
    const revision: number = this._revision;
    try {
      await this._delegates.storage.save(this._reference.id, this.toData());
      this._savedRevision = revision;
    } finally {
      this._scheduleSave();
    }
  }

  /** Marks a committed persistent mutation and requests a bounded save deadline. */
  private _requestSave(): void {
    this._revision += 1;
    this._scheduleSave();
  }

  /**
   * Coalesces mutations for one second without postponing the deadline on every tick.
   * Saves run in the operation queue; failures are reported there and retried later.
   */
  private _scheduleSave(): void {
    if (
      this._state !== 'ready' ||
      this._revision === this._savedRevision ||
      this._saveTimer !== null ||
      this._autosavePending
    ) {
      return;
    }
    const generation: number = this._saveGeneration;
    this._saveTimer = {
      handle: this._delegates.runtime.schedule((): void => {
        if (generation !== this._saveGeneration || this._state !== 'ready') {
          return;
        }
        this._saveTimer = null;
        this._autosavePending = true;
        const operation: Promise<void> = this._enqueue(
          'Save canvas',
          async (): Promise<void> => {
            if (
              this._state === 'ready' &&
              this._revision !== this._savedRevision
            ) {
              await this._save();
            }
          },
        );
        const finish: () => void = (): void => {
          this._autosavePending = false;
          this._scheduleSave();
        };
        void operation.then(finish, finish);
      }, 1000),
    };
  }

  /** Cancels the save deadline and invalidates callbacks already queued by the host. */
  private _cancelSaveTimer(): void {
    this._saveGeneration += 1;
    if (this._saveTimer !== null) {
      this._delegates.runtime.cancel(this._saveTimer.handle);
      this._saveTimer = null;
    }
  }

  /**
   * Dispatches an event and retains a bounded list of synchronous observer failures.
   * @param event - Domain or worker event to process.
   * @param persistent - Whether the event represents changed persisted data rather than only history or a transient operation.
   */
  private _emit(event: CanvasEvent, persistent: boolean = true): void {
    if (persistent && event instanceof CanvasChangedEvent) {
      this._requestSave();
    }
    try {
      this._delegates.events.handleEvent(event);
    } catch (error: unknown) {
      this._observerErrors.push(error);
      if (this._observerErrors.length > 100) {
        this._observerErrors.shift();
      }
    }
  }
}
