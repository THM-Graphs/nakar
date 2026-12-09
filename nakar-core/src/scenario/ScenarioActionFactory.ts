import { match } from 'ts-pattern';
import { InvalidDataError } from '../error/InvalidDataError';
import type { LayoutData } from './LayoutData';
import type { ScenarioActionData } from './ScenarioActionData';
import { CompressNodesAction } from '../actions/CompressNodesAction';
import { CompressRelationshipsAction } from '../actions/CompressRelationshipsAction';
import { CircleLayoutAction } from '../actions/CircleLayoutAction';
import { ForceDirectedLayoutAction } from '../actions/ForceDirectedLayoutAction';
import { HierarchyLayoutAction } from '../actions/HierarchyLayoutAction';
import { ConfigureViewAction } from '../actions/ConfigureViewAction';
import { SetViewSettingsAction } from '../actions/SetViewSettingsAction';
import { ConnectResultNodesAction } from '../actions/ConnectResultNodesAction';
import type { CanvasAction } from '../actions/CanvasAction';

/**
 * Creates concrete polymorphic canvas actions from serialized scenario instructions.
 */
export class ScenarioActionFactory {
  /**
   * Creates the concrete canvas action corresponding to a serialized scenario instruction.
   * @param data - Data object or snapshot used to initialize the operation.
   * @returns The concrete action implementing the serialized instruction.
   * @throws {@link error/CanvasError!CanvasError | CanvasError} When the input, lifecycle state or permissions do not satisfy this operation’s requirements.
   */
  public create(data: ScenarioActionData): CanvasAction {
    return match(data)
      .returnType<CanvasAction>()
      .with(
        { type: 'connectResultNodes' },
        (): CanvasAction => new ConnectResultNodesAction(),
      )
      .with(
        { type: 'compressNodes' },
        (
          action: Extract<ScenarioActionData, { type: 'compressNodes' }>,
        ): CanvasAction => new CompressNodesAction(action.label),
      )
      .with(
        { type: 'compressRelationships' },
        (): CanvasAction => new CompressRelationshipsAction(),
      )
      .with(
        { type: 'resetVisualization' },
        (): CanvasAction => new SetViewSettingsAction(),
      )
      .with(
        { type: 'layout' },
        (
          action: Extract<ScenarioActionData, { type: 'layout' }>,
        ): CanvasAction =>
          match(action.layout)
            .returnType<CanvasAction>()
            .with(
              { type: 'circle' },
              (layout: Extract<LayoutData, { type: 'circle' }>): CanvasAction =>
                new CircleLayoutAction(
                  layout.nodeIds ?? layout.label ?? [],
                  layout.radius,
                ),
            )
            .with(
              { type: 'hierarchy' },
              (
                layout: Extract<LayoutData, { type: 'hierarchy' }>,
              ): CanvasAction => new HierarchyLayoutAction(layout.edgeType),
            )
            .with(
              { type: 'forceDirected' },
              (
                layout: Extract<LayoutData, { type: 'forceDirected' }>,
              ): CanvasAction =>
                new ForceDirectedLayoutAction(
                  layout.nodeIds ?? layout.label ?? [],
                ),
            )
            .otherwise((): never => {
              throw new InvalidDataError('Unknown layout type.');
            }),
      )
      .with(
        { type: 'setGrowNodesBasedOnDegree' },
        { type: 'setRelationshipClusterSize' },
        { type: 'setNodeColor' },
        { type: 'setNodeRadius' },
        { type: 'setNodeTitleProperty' },
        { type: 'setRelationshipColor' },
        { type: 'setRelationshipWidth' },
        (
          action: ConstructorParameters<typeof ConfigureViewAction>[0],
        ): CanvasAction => new ConfigureViewAction(action),
      )
      .exhaustive((): never => {
        throw new InvalidDataError('Unknown scenario action.');
      });
  }
}
