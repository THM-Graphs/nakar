import type { NodeData } from '../graph/NodeData';
import type { EdgeData } from '../graph/EdgeData';
import type { CanvasData } from '../canvas/CanvasData';
import { Graph } from '../graph/Graph';
import { CanvasViewSettings } from '../view-settings/CanvasViewSettings';
import type { QueryResult } from '../database/QueryResult';
import type { Delegates } from '../canvas/Delegates';
import { Canvas } from '../canvas/Canvas';
import { MockStorageDelegate } from './MockStorageDelegate.test';
import { MockGraphSourceDelegate } from './MockGraphSourceDelegate.test';
import type { AccessDelegate } from '../users/AccessDelegate';
import { ForbiddenError } from '../error/ForbiddenError';
import { MockEventDelegate } from './MockEventDelegate.test';
import { MockWorkerDelegate } from './MockWorkerDelegate.test';
import { MockRuntimeDelegate } from './MockRuntimeDelegate.test';
import type { UserData } from '../users/UserData';
import { User } from '../users/User';
import type { WorkerCommand } from '../physics/WorkerCommand';
import { CanvasActionContext } from '../actions/CanvasActionContext';
import type { PhysicalGraph } from '../physics/physical-graph/PhysicalGraph';
import type { PhysicalNode } from '../physics/physical-graph/PhysicalNode';
import { PhysicsWorker } from '../physics/PhysicsWorker';
import type { WorkerEvent } from '../physics/WorkerEvent';
import type { PhysicsWorkerListener } from '../physics/PhysicsWorkerListener';
import { PhysicsRuntime } from '../physics/PhysicsRuntime';
import type { PhysicsOptions } from '../physics/PhysicsOptions';
import type { MockTimer } from './MockTimer.test';
import type { CanvasAction } from '../actions/CanvasAction';

export class TestHarness {
  public static deferred(): { promise: Promise<void>; resolve(): void } {
    let release: () => void = (): void => undefined;
    const promise: Promise<void> = new Promise<void>(
      (resolve: () => void): void => {
        release = resolve;
      },
    );
    return { promise, resolve: release };
  }

  public static async interactDuringAction(
    h: ReturnType<typeof TestHarness.harness>,
    action: CanvasAction,
    interact: () => Promise<void>,
    result: QueryResult = TestHarness.result(),
  ): Promise<boolean> {
    const entered: ReturnType<typeof TestHarness.deferred> =
      TestHarness.deferred();
    const resume: ReturnType<typeof TestHarness.deferred> =
      TestHarness.deferred();
    h.source.handler = async (): Promise<QueryResult> => {
      entered.resolve();
      await resume.promise;
      return structuredClone(result);
    };
    const operation: Promise<void> = h.canvas.execute(
      TestHarness.user(),
      action,
    );
    await entered.promise;
    let finished: boolean = false;
    const interaction: Promise<void> = interact();
    void interaction.then(
      (): void => {
        finished = true;
      },
      (): void => {
        finished = true;
      },
    );
    await new Promise<void>((resolve: () => void): void => {
      setImmediate(resolve);
    });
    const independent: boolean = finished;
    resume.resolve();
    await Promise.all([operation, interaction]);
    return independent;
  }

  public static physicsRuntime(
    tickMilliseconds: number = 1,
    options: Partial<PhysicsOptions> = {},
  ): {
    runtime: PhysicsRuntime;
    delegate: MockRuntimeDelegate;
  } {
    const delegate: MockRuntimeDelegate = new MockRuntimeDelegate();
    delegate.now = (): number => {
      const time: number = delegate.time;
      delegate.time += tickMilliseconds;
      return time;
    };
    return { runtime: new PhysicsRuntime(delegate, options), delegate };
  }

  public static runPhysicsBatch(delegate: MockRuntimeDelegate): void {
    const timer: MockTimer | undefined = delegate.timers.find(
      (entry: MockTimer): boolean => !entry.cancelled,
    );
    if (timer === undefined) {
      throw new Error('No scheduled physics batch.');
    }
    delegate.time = Math.max(delegate.time, timer.at);
    timer.cancelled = true;
    timer.callback();
  }

  public static node(id: string, overrides: Partial<NodeData> = {}): NodeData {
    return {
      id,
      nativeId: id,
      sourceId: 'source',
      sourceTitle: null,
      labels: ['Person'],
      properties: { name: id },
      namesInQuery: [],
      compressed: [],
      compressedIds: [],
      creationReason: 'query',
      position: { x: 0, y: 0 },
      locked: false,
      url: null,
      coverImageUrl: null,
      noteIds: [],
      scenarioGroups: [],
      ...overrides,
    };
  }
  public static edge(
    id: string,
    from: string = 'a',
    to: string = 'b',
    overrides: Partial<EdgeData> = {},
  ): EdgeData {
    return {
      id,
      nativeId: id,
      sourceId: 'source',
      sourceTitle: null,
      properties: {},
      namesInQuery: [],
      compressed: [],
      compressedIds: [],
      creationReason: 'query',
      startNodeId: from,
      endNodeId: to,
      startNativeNodeId: from,
      endNativeNodeId: to,
      type: 'KNOWS',
      ...overrides,
    };
  }
  public static canvasData(
    nodes: NodeData[] = [
      TestHarness.node('a'),
      TestHarness.node('b'),
      TestHarness.node('c'),
    ],
    edges: EdgeData[] = [TestHarness.edge('ab')],
  ): CanvasData {
    return {
      graph: { ...new Graph().toData(), nodes, edges },
      viewSettings: new CanvasViewSettings().toData(),
    };
  }
  public static result(
    nodes: NodeData[] = [],
    edges: EdgeData[] = [],
    limitReached: boolean = false,
  ): QueryResult {
    return { nodes, edges, table: [], limitReached };
  }
  public static harness(): {
    canvas: Canvas;

    delegates: Delegates;

    storage: MockStorageDelegate;

    source: MockGraphSourceDelegate;

    allowedUsers: (string | null)[];

    events: MockEventDelegate;

    worker: MockWorkerDelegate;

    runtime: MockRuntimeDelegate;
  } {
    const storage: MockStorageDelegate = new MockStorageDelegate();
    const source: MockGraphSourceDelegate = new MockGraphSourceDelegate();
    const allowedUsers: (string | null)[] = ['owner', 'collaborator'];
    const access: AccessDelegate = {
      requireAccess: (canvasId: string, user: UserData): Promise<void> =>
        canvasId === 'canvas' && allowedUsers.includes(user.id)
          ? Promise.resolve()
          : Promise.reject(
              new ForbiddenError('User cannot access this canvas.'),
            ),
    };
    const events: MockEventDelegate = new MockEventDelegate();
    const worker: MockWorkerDelegate = new MockWorkerDelegate();
    const runtime: MockRuntimeDelegate = new MockRuntimeDelegate();
    const delegates: Delegates = {
      storage,
      source,
      access,
      events,
      worker,
      runtime,
    };
    return {
      canvas: new Canvas({ id: 'canvas', title: 'Canvas' }, delegates),
      delegates,
      storage,
      source,
      allowedUsers,
      events,
      worker,
      runtime,
    };
  }
  public static user(
    id: string | null = 'owner',
    sessionId: string = 'session',
  ): User {
    const data: UserData = { id, sessionId, username: id, position: null };
    return new User(data);
  }
  public static latestGraph(
    commands: WorkerCommand[],
  ): Extract<WorkerCommand, { type: 'graph' }> {
    let graph: Extract<WorkerCommand, { type: 'graph' }> | null = null;
    for (const command of commands) {
      if (command.type === 'graph') {
        graph = structuredClone(command);
      } else if (command.type === 'update' && graph !== null) {
        graph.revision = command.revision;
        for (const [id, position] of Object.entries(command.positions)) {
          const node: PhysicalNode | null = graph.graph.nodes[id];
          if (node !== null) {
            node.positionX = position.x;
            node.positionY = position.y;
          }
        }
        for (const [id, locked] of Object.entries(command.locks)) {
          const node: PhysicalNode | null = graph.graph.nodes[id];
          if (node !== null) {
            node.locked = locked;
          }
        }
      }
    }
    if (graph === null) {
      throw new Error('No graph command');
    }
    return graph;
  }
  public static context(liveNodes: readonly NodeData[] = []): {
    context: CanvasActionContext;
    h: ReturnType<typeof TestHarness.harness>;
  } {
    const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
    return {
      context: new CanvasActionContext(
        TestHarness.canvasData(),
        'canvas',
        h.storage.sources,
        h.delegates,
        [],
        liveNodes,
      ),
      h,
    };
  }
  public static physical(): PhysicalGraph {
    return new Graph(TestHarness.canvasData().graph).toPhysicalGraph(
      new CanvasViewSettings(),
    );
  }
  public static driftingPhysicalGraph(): PhysicalGraph {
    const graph: PhysicalGraph = TestHarness.physical();
    const node: PhysicalNode | null = graph.nodes['a'];
    if (node === null) {
      throw new Error('Missing test node.');
    }
    return {
      nodes: { a: { ...node, radius: 0, velocityX: 10, velocityY: 0 } },
      edges: {},
    };
  }
  public static setup(): {
    worker: PhysicsWorker;
    delegate: MockWorkerDelegate;
    messages: WorkerEvent[];
    errors: unknown[];
  } {
    const delegate: MockWorkerDelegate = new MockWorkerDelegate();
    const messages: WorkerEvent[] = [];
    const errors: unknown[] = [];
    const listener: PhysicsWorkerListener = {
      onMessage: (event: WorkerEvent): void => {
        messages.push(event);
      },
      onError: (error: unknown): void => {
        errors.push(error);
      },
    };
    return {
      worker: new PhysicsWorker(delegate, listener),
      delegate,
      messages,
      errors,
    };
  }
}
