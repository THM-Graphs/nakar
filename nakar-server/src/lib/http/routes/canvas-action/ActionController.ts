import { ViewSettingsHelper } from '../../../live-canvas/view-settings/ViewSettingsHelper';
import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { LoadScenarioRequestBodyDto } from './dto/LoadScenarioRequestBodyDto';
import { SMap } from 'nakar-core/map';
import { SSet } from 'nakar-core/set';
import { ExpandNodeRequestBodyDto } from './dto/ExpandNodeRequestBodyDto';
import { DeleteElementsRequestBodyDto } from './dto/DeleteElementsRequestBodyDto';
import { ScenarioArgumentDto } from './dto/ScenarioArgumentDto';
import { UnlockNodesRequestBodyDto } from './dto/UnlockNodesRequestBodyDto';
import { FocusNodesRequestBodyDto } from './dto/FocusNodesRequestBodyDto';
import { FocusRelationshipsRequestBodyDto } from './dto/FocusRelationshipsRequestBodyDto';
import { FocusRelationshipTypeRequestBodyDto } from './dto/FocusRelationshipTypeRequestBodyDto';
import { RunQueryRequestBodyDto } from './dto/RunQueryRequestBodyDto';
import { CompressNodesRequestBodyDto } from './dto/CompressNodesRequestBodyDto';
import { LayoutRequestBodyDto } from './dto/LayoutRequestBodyDto';
import { ShowShortestPathRequestBodyDto } from './dto/ShowShortestPathRequestBodyDto';
import { LoadNodeRequestBodyDto } from './dto/LoadNodeRequestBodyDto';
import { FlipCanvasRequestBodyDto } from './dto/FlipCanvasRequestBodyDto';
import { ExpandRelationshipClusterRequestBodyDto } from './dto/ExpandRelationshipClusterRequestBodyDto';
import { LiveCanvasViewSettingsDto } from '../../../schema/dtos/LiveCanvasViewSettingsDto';
import type { ViewSettings } from 'nakar-core/view-settings';
import { LiveCanvasService } from '../../../live-canvas/LiveCanvasService';
import { UserIsLoggedIn } from '../../guards/UserIsLoggedIn';
import { LiveCanvas } from '../../../live-canvas/LiveCanvas';
import { UserCanAccessRoom } from '../../guards/UserCanAccessRoom';
import { CanvasBelongsToRoom } from '../../guards/CanvasBelongsToRoom';
import { CanvasDto } from '../../../schema/dtos/CanvasDto';

/**
 * Controller to handle canvas actions.
 * Only a few select actions require the user to be logged in.
 */
@Controller('room/:roomId/canvas/:canvasId/action')
@ApiParam({
  name: 'canvasId',
  required: true,
  type: 'string',
})
@ApiParam({
  name: 'roomId',
  required: true,
  type: 'string',
})
@UseGuards(UserCanAccessRoom)
@UseGuards(CanvasBelongsToRoom)
export class ActionController {
  public constructor(private readonly _canvasService: LiveCanvasService) {}

  @Post('create-canvas')
  @HttpCode(200)
  @ApiResponse({ status: 200, type: CanvasDto })
  public async createCanvas(
    @Param('roomId') roomId: string,
    @Param('canvasId') canvasId: string,
  ): Promise<CanvasDto> {
    const canvas: LiveCanvas =
      await this._canvasService.getOrStartCanvasWithId(canvasId);
    return await canvas.createCanvas({ roomId });
  }

  @Post('close-canvas')
  @HttpCode(200)
  @ApiResponse({
    status: 409,
    description: 'The last canvas cannot be deleted.',
  })
  public async closeCanvas(
    @Param('roomId') roomId: string,
    @Param('canvasId') canvasId: string,
  ): Promise<void> {
    const canvas: LiveCanvas =
      await this._canvasService.getOrStartCanvasWithId(canvasId);
    await canvas.closeCanvas({ roomId });
  }

  @Post('duplicate-canvas')
  @HttpCode(200)
  @ApiResponse({ status: 200, type: CanvasDto })
  public async duplicateCanvas(
    @Param('roomId') roomId: string,
    @Param('canvasId') canvasId: string,
  ): Promise<CanvasDto> {
    const canvas: LiveCanvas =
      await this._canvasService.getOrStartCanvasWithId(canvasId);
    return await canvas.duplicateCanvas({ roomId });
  }

  @Post('close-other-canvases')
  @HttpCode(200)
  public async closeOtherCanvases(
    @Param('roomId') roomId: string,
    @Param('canvasId') canvasId: string,
  ): Promise<void> {
    const canvas: LiveCanvas =
      await this._canvasService.getOrStartCanvasWithId(canvasId);
    await canvas.closeOtherCanvases({ roomId });
  }

  @Post('load-scenario')
  @HttpCode(200)
  @ApiBody({ type: LoadScenarioRequestBodyDto })
  public loadScenario(
    @Body() body: LoadScenarioRequestBodyDto,
    @Param('canvasId') canvasId: string,
  ): void {
    const scenarioId: string = body.scenarioId;
    const args: readonly ScenarioArgumentDto[] = body.arguments;

    const scenarioArgs: SMap<string, string> = args.reduce(
      (
        akku: SMap<string, string>,
        next: ScenarioArgumentDto,
      ): SMap<string, string> => {
        return akku.bySetting(next.identifier, next.value);
      },
      new SMap<string, string>(),
    );

    this._canvasService.getCanvasWithId(canvasId).loadScenario({
      scenarioId: scenarioId,
      arguments: scenarioArgs,
      additive: body.additive,
    });
  }

  @Post('reload-scenario')
  @HttpCode(200)
  public reloadScenario(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).reloadScenario();
  }

  @Post('expand-node')
  @HttpCode(200)
  @ApiBody({ type: ExpandNodeRequestBodyDto })
  public expandNode(
    @Body() body: ExpandNodeRequestBodyDto,
    @Param('canvasId') canvasId: string,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).expandNode({
      nodeIds: body.nodeIds,
      limit:
        body.limit != null
          ? {
              relationships: new SSet(body.limit.relationships),
              labels: new SSet(body.limit.labels),
            }
          : null,
    });
  }

  @Post('delete-elements')
  @HttpCode(200)
  public deleteElements(
    @Param('canvasId') canvasId: string,
    @Body() body: DeleteElementsRequestBodyDto,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).deleteElements({
      nodeIds: body.nodes,
      labels: body.labels,
      edgeIds: body.edges,
      edgeTypes: body.edgeTypes,
    });
  }

  @Post('relayout')
  @HttpCode(200)
  public relayout(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).relayout();
  }

  @Post('unlock-nodes')
  @HttpCode(200)
  public unlockNodes(
    @Param('canvasId') canvasId: string,
    @Body() body: UnlockNodesRequestBodyDto,
  ): void {
    this._canvasService
      .getCanvasWithId(canvasId)
      .unlockNodes({ nodeIds: body.nodes });
  }

  @Post('focus-nodes')
  @HttpCode(200)
  @ApiBody({ type: FocusNodesRequestBodyDto })
  public focusNodes(
    @Param('canvasId') canvasId: string,
    @Body() body: FocusNodesRequestBodyDto,
  ): void {
    this._canvasService
      .getCanvasWithId(canvasId)
      .focusNodes({ nodeIds: body.nodes });
  }

  @Post('focus-relationships')
  @HttpCode(200)
  @ApiBody({ type: FocusRelationshipsRequestBodyDto })
  public focusRelationships(
    @Param('canvasId') canvasId: string,
    @Body() body: FocusRelationshipsRequestBodyDto,
  ): void {
    this._canvasService
      .getCanvasWithId(canvasId)
      .focusRelationships({ edgeIds: body.edges });
  }

  @Post('focus-relationship-type')
  @HttpCode(200)
  @ApiBody({ type: FocusRelationshipTypeRequestBodyDto })
  public focusRelationshipType(
    @Param('canvasId') canvasId: string,
    @Body() body: FocusRelationshipTypeRequestBodyDto,
  ): void {
    this._canvasService
      .getCanvasWithId(canvasId)
      .focusRelationshipType({ relationshipTypes: body.relationshipTypes });
  }

  @Post('undo')
  @HttpCode(200)
  public undo(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).undo();
  }

  @Post('redo')
  @HttpCode(200)
  public redo(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).redo();
  }

  @Post('run-query')
  @HttpCode(200)
  @UseGuards(UserIsLoggedIn)
  @ApiOperation({
    description: 'The user must be logged in.',
  })
  public runQuery(
    @Param('canvasId') canvasId: string,
    @Body() body: RunQueryRequestBodyDto,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).runQuery({
      query: body.query,
      databaseId: body.databaseId,
      replace: body.replace,
    });
  }

  @Post('connect-result-nodes')
  @HttpCode(200)
  public connectResultNodes(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).connectResultNodes();
  }

  @Post('unlock-all-nodes')
  @HttpCode(200)
  public unlockAllNodes(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).unlockAllNodes();
  }

  @Post('flip-canvas')
  @HttpCode(200)
  @ApiBody({ type: FlipCanvasRequestBodyDto })
  public flipCanvas(
    @Param('canvasId') canvasId: string,
    @Body() body: FlipCanvasRequestBodyDto,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).flipCanvas({
      axis: body.axis,
    });
  }

  @Post('remove-dangling-nodes')
  @HttpCode(200)
  public removeDanglingNodes(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).removeDanglingNodes();
  }

  @Post('compress-relationships')
  @HttpCode(200)
  public compressRelationships(@Param('canvasId') canvasId: string): void {
    this._canvasService.getCanvasWithId(canvasId).compressRelationships();
  }

  @Post('expand-relationship-cluster')
  @HttpCode(200)
  @ApiBody({ type: ExpandRelationshipClusterRequestBodyDto })
  public expandRelationshipCluster(
    @Param('canvasId') canvasId: string,
    @Body() body: ExpandRelationshipClusterRequestBodyDto,
  ): void {
    this._canvasService
      .getCanvasWithId(canvasId)
      .expandRelationshipCluster({ edgeIds: body.edgeIds });
  }

  @Post('compress-nodes')
  @HttpCode(200)
  public compressNodes(
    @Param('canvasId') canvasId: string,
    @Body() body: CompressNodesRequestBodyDto,
  ): void {
    this._canvasService
      .getCanvasWithId(canvasId)
      .compressNodes({ label: body.label });
  }

  @Post('layout')
  @HttpCode(200)
  public layout(
    @Param('canvasId') canvasId: string,
    @Body() body: LayoutRequestBodyDto,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).layout({
      layoutSpecification: body.layoutSpecification,
    });
  }

  @Post('show-shortest-path')
  @HttpCode(200)
  public showShortestPath(
    @Param('canvasId') canvasId: string,
    @Body() body: ShowShortestPathRequestBodyDto,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).showShortestPath({
      nodeIds: body.nodeIds,
    });
  }

  @Post('load-node')
  @HttpCode(200)
  public loadNode(
    @Param('canvasId') canvasId: string,
    @Body() body: LoadNodeRequestBodyDto,
  ): void {
    this._canvasService.getCanvasWithId(canvasId).loadNode({
      nativeNodeId: body.nativeNodeId,
      databaseId: body.databaseId,
    });
  }

  @Post('set-view-settings')
  @HttpCode(200)
  public setViewSettings(
    @Param('canvasId') canvasId: string,
    @Body() body: LiveCanvasViewSettingsDto,
  ): void {
    const canvas: LiveCanvas = this._canvasService.getCanvasWithId(canvasId);
    const viewSettings: ViewSettings = ViewSettingsHelper.fromSchema(
      body,
      canvas.labels,
      canvas.edgeTypes,
    );
    canvas.setViewSettings(viewSettings);
  }

  @Post('reset-view-settings')
  @HttpCode(200)
  public resetViewSettings(@Param('canvasId') canvasId: string): void {
    const canvas: LiveCanvas = this._canvasService.getCanvasWithId(canvasId);
    canvas.resetViewSettings();
  }
}
