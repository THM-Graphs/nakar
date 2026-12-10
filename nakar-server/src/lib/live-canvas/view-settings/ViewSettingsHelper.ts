import { match } from 'ts-pattern';
import { LiveCanvasLabelViewSettingsColorIndexDto } from '../../schema/dtos/LiveCanvasLabelViewSettingsColorIndexDto';
import { LiveCanvasEdgeViewSettingsColorIndexDto } from '../../schema/dtos/LiveCanvasEdgeViewSettingsColorIndexDto';
import { SMap } from 'nakar-core/map';
import {
  type ColorIndex,
  EdgeViewSettings,
  LabelViewSettings,
  ViewSettings,
} from 'nakar-core/view-settings';
import type { LiveCanvasViewSettingsDto } from '../../schema/dtos/LiveCanvasViewSettingsDto';
import type { LiveCanvasLabelViewSettingsDto } from '../../schema/dtos/LiveCanvasLabelViewSettingsDto';
import type { LiveCanvasEdgeViewSettingsDto } from '../../schema/dtos/LiveCanvasEdgeViewSettingsDto';

export class ViewSettingsHelper {
  public static fromSchema(
    input: LiveCanvasViewSettingsDto,
    labels: string[],
    edgeTypes: string[],
  ): ViewSettings {
    return new ViewSettings({
      compressRelationshipsWidthFactor: input.compressRelationshipsWidthFactor,
      growNodesBasedOnDegree: input.growNodesBasedOnDegree,
      growNodesBasedOnDegreeFactor: input.growNodesBasedOnDegreeFactor,
      scaleType: ViewSettings.default().scaleType,
      labelSettings: new SMap<string, LabelViewSettings>(
        input.labelSettings
          .filter((entry: LiveCanvasLabelViewSettingsDto): boolean =>
            labels.includes(entry.label),
          )
          .map(
            (
              entry: LiveCanvasLabelViewSettingsDto,
            ): [string, LabelViewSettings] => [
              entry.label,
              new LabelViewSettings({
                radius: entry.radius,
                customRadius: entry.customRadius,
                colorIndex: entry.colorIndex,
                titleProperty: entry.titleProperty,
                customTitleProperty: entry.customTitleProperty,
              }),
            ],
          ),
      ),
      edgeSettings: new SMap<string, EdgeViewSettings>(
        input.edgeSettings
          .filter((entry: LiveCanvasEdgeViewSettingsDto): boolean =>
            edgeTypes.includes(entry.edgeType),
          )
          .map(
            (
              entry: LiveCanvasEdgeViewSettingsDto,
            ): [string, EdgeViewSettings] => [
              entry.edgeType,
              new EdgeViewSettings({
                width: entry.width,
                customWidth: entry.customWidth,
                colorIndex: entry.colorIndex,
                customColor: entry.customColor,
              }),
            ],
          ),
      ),
    });
  }

  public static toSchema(
    settings: ViewSettings,
    labels: string[],
    edgeTypes: string[],
  ): LiveCanvasViewSettingsDto {
    return {
      compressRelationshipsWidthFactor:
        settings.compressRelationshipsWidthFactor,
      growNodesBasedOnDegree: settings.growNodesBasedOnDegree,
      growNodesBasedOnDegreeFactor: settings.growNodesBasedOnDegreeFactor,
      labelSettings: labels.map(
        (label: string): LiveCanvasLabelViewSettingsDto => {
          const entry: LabelViewSettings = settings.getLabelSettings(label);
          return {
            label,
            radius: entry.radius,
            customRadius: entry.customRadius,
            colorIndex: this._toColorIndexDto(entry.colorIndex),
            titleProperty: entry.titleProperty,
            customTitleProperty: entry.customTitleProperty,
          };
        },
      ),
      edgeSettings: edgeTypes.map(
        (edgeType: string): LiveCanvasEdgeViewSettingsDto => {
          const entry: EdgeViewSettings = settings.getEdgeSettings(edgeType);
          return {
            edgeType,
            width: entry.width,
            customWidth: entry.customWidth,
            colorIndex: this._toEdgeColorIndexDto(entry.colorIndex),
            customColor: entry.customColor,
          };
        },
      ),
    };
  }

  private static _toColorIndexDto(
    colorIndex: ColorIndex,
  ): LiveCanvasLabelViewSettingsColorIndexDto {
    return match(colorIndex)
      .with(
        0,
        (): LiveCanvasLabelViewSettingsColorIndexDto =>
          LiveCanvasLabelViewSettingsColorIndexDto._0,
      )
      .with(
        1,
        (): LiveCanvasLabelViewSettingsColorIndexDto =>
          LiveCanvasLabelViewSettingsColorIndexDto._1,
      )
      .with(
        2,
        (): LiveCanvasLabelViewSettingsColorIndexDto =>
          LiveCanvasLabelViewSettingsColorIndexDto._2,
      )
      .with(
        3,
        (): LiveCanvasLabelViewSettingsColorIndexDto =>
          LiveCanvasLabelViewSettingsColorIndexDto._3,
      )
      .with(
        4,
        (): LiveCanvasLabelViewSettingsColorIndexDto =>
          LiveCanvasLabelViewSettingsColorIndexDto._4,
      )
      .with(
        5,
        (): LiveCanvasLabelViewSettingsColorIndexDto =>
          LiveCanvasLabelViewSettingsColorIndexDto._5,
      )
      .exhaustive();
  }

  private static _toEdgeColorIndexDto(
    colorIndex: ColorIndex,
  ): LiveCanvasEdgeViewSettingsColorIndexDto {
    return match(colorIndex)
      .with(
        0,
        (): LiveCanvasEdgeViewSettingsColorIndexDto =>
          LiveCanvasEdgeViewSettingsColorIndexDto._0,
      )
      .with(
        1,
        (): LiveCanvasEdgeViewSettingsColorIndexDto =>
          LiveCanvasEdgeViewSettingsColorIndexDto._1,
      )
      .with(
        2,
        (): LiveCanvasEdgeViewSettingsColorIndexDto =>
          LiveCanvasEdgeViewSettingsColorIndexDto._2,
      )
      .with(
        3,
        (): LiveCanvasEdgeViewSettingsColorIndexDto =>
          LiveCanvasEdgeViewSettingsColorIndexDto._3,
      )
      .with(
        4,
        (): LiveCanvasEdgeViewSettingsColorIndexDto =>
          LiveCanvasEdgeViewSettingsColorIndexDto._4,
      )
      .with(
        5,
        (): LiveCanvasEdgeViewSettingsColorIndexDto =>
          LiveCanvasEdgeViewSettingsColorIndexDto._5,
      )
      .exhaustive();
  }
}
