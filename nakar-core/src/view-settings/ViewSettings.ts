import { SMap } from '../map/Map';
import { Range } from '../range/Range';
import type { ScaleType } from '../range/ScaleType';
import { EdgeViewSettings } from './EdgeViewSettings';
import { LabelViewSettings } from './LabelViewSettings';
import { ViewSettingsError } from './ViewSettingsError';

/** Visualization settings and per-label and per-edge overrides for a canvas. */
export class ViewSettings {
  private _compressRelationshipsWidthFactor: number;
  private _growNodesBasedOnDegree: boolean;
  private _growNodesBasedOnDegreeFactor: number;
  private _scaleType: ScaleType;
  private _labelSettings: SMap<string, LabelViewSettings>;
  private _edgeSettings: SMap<string, EdgeViewSettings>;

  /**
   * Creates canvas settings with the supplied values or their defaults.
   *
   * @throws {ViewSettingsError} If a supplied value or entry is invalid.
   */
  public constructor(
    compressRelationshipsWidthFactor: number = 10,
    growNodesBasedOnDegree: boolean = false,
    growNodesBasedOnDegreeFactor: number = 2,
    scaleType: ScaleType = 'linear',
    labelSettings: SMap<string, LabelViewSettings> = new SMap<
      string,
      LabelViewSettings
    >(),
    edgeSettings: SMap<string, EdgeViewSettings> = new SMap<
      string,
      EdgeViewSettings
    >(),
  ) {
    this._compressRelationshipsWidthFactor = compressRelationshipsWidthFactor;
    this._growNodesBasedOnDegree = growNodesBasedOnDegree;
    this._growNodesBasedOnDegreeFactor = growNodesBasedOnDegreeFactor;
    this._scaleType = scaleType;
    this._labelSettings = labelSettings;
    this._edgeSettings = edgeSettings;
    this.validate();
    this._labelSettings = labelSettings.copy();
    this._edgeSettings = edgeSettings.copy();
  }

  /** Factor used to scale compressed relationship widths. */
  public get compressRelationshipsWidthFactor(): number {
    return this._compressRelationshipsWidthFactor;
  }

  /** Whether node size depends on graph degree. */
  public get growNodesBasedOnDegree(): boolean {
    return this._growNodesBasedOnDegree;
  }

  /** Upper factor for degree-based node growth. */
  public get growNodesBasedOnDegreeFactor(): number {
    return this._growNodesBasedOnDegreeFactor;
  }

  /** Scale used to map graph metrics to visual values. */
  public get scaleType(): ScaleType {
    return this._scaleType;
  }

  /** Settings keyed by node label. Returns a shallow copy of the map. */
  public get labelSettings(): SMap<string, LabelViewSettings> {
    return this._labelSettings.copy();
  }

  /** Settings keyed by relationship type. Returns a shallow copy of the map. */
  public get edgeSettings(): SMap<string, EdgeViewSettings> {
    return this._edgeSettings.copy();
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set compressRelationshipsWidthFactor(value: number) {
    const previous: number = this._compressRelationshipsWidthFactor;
    this._compressRelationshipsWidthFactor = value;
    try {
      this.validate();
    } catch (error) {
      this._compressRelationshipsWidthFactor = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set growNodesBasedOnDegree(value: boolean) {
    const previous: boolean = this._growNodesBasedOnDegree;
    this._growNodesBasedOnDegree = value;
    try {
      this.validate();
    } catch (error) {
      this._growNodesBasedOnDegree = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set growNodesBasedOnDegreeFactor(value: number) {
    const previous: number = this._growNodesBasedOnDegreeFactor;
    this._growNodesBasedOnDegreeFactor = value;
    try {
      this.validate();
    } catch (error) {
      this._growNodesBasedOnDegreeFactor = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set scaleType(value: ScaleType) {
    const previous: ScaleType = this._scaleType;
    this._scaleType = value;
    try {
      this.validate();
    } catch (error) {
      this._scaleType = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set labelSettings(value: SMap<string, LabelViewSettings>) {
    const previous: SMap<string, LabelViewSettings> = this._labelSettings;
    this._labelSettings = value;
    try {
      this.validate();
      this._labelSettings = value.copy();
    } catch (error) {
      this._labelSettings = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set edgeSettings(value: SMap<string, EdgeViewSettings>) {
    const previous: SMap<string, EdgeViewSettings> = this._edgeSettings;
    this._edgeSettings = value;
    try {
      this.validate();
      this._edgeSettings = value.copy();
    } catch (error) {
      this._edgeSettings = previous;
      throw error;
    }
  }

  /** Creates an empty canvas settings instance with the default global values. */
  public static defaultViewSettings(): ViewSettings {
    return new ViewSettings();
  }

  /** Returns the edge settings, storing defaults when the key is new. */
  public getEdgeSettings(edgeType: string): EdgeViewSettings {
    const existing: EdgeViewSettings | undefined =
      this._edgeSettings.get(edgeType);
    if (existing != null) {
      return existing;
    }

    const settings: EdgeViewSettings = new EdgeViewSettings();
    this.edgeSettings = this._edgeSettings.bySetting(edgeType, settings);
    return settings;
  }

  /** Returns the label settings, assigning the least-used color when the key is new. */
  public getLabelSettings(label: string): LabelViewSettings {
    const existing: LabelViewSettings | undefined =
      this._labelSettings.get(label);
    if (existing != null) {
      return existing;
    }

    const colorCounts: number[] = [0, 0, 0, 0, 0, 0];
    for (const settings of this._labelSettings.values()) {
      colorCounts[settings.colorIndex] += 1;
    }

    const colorIndex: number = colorCounts.indexOf(Math.min(...colorCounts));
    const settings: LabelViewSettings = new LabelViewSettings(
      40,
      false,
      colorIndex,
    );
    this.labelSettings = this._labelSettings.bySetting(label, settings);
    return settings;
  }

  /**
   * Returns an independent merge of both settings maps.
   * Entries from the supplied settings win on duplicate keys.
   * Global values come from the supplied settings, except for the current scale type.
   */
  public mergedWith(other: ViewSettings): ViewSettings {
    return new ViewSettings(
      other.compressRelationshipsWidthFactor,
      other.growNodesBasedOnDegree,
      other.growNodesBasedOnDegreeFactor,
      this.scaleType,
      this._labelSettings
        .byMergingAndOverwritingWith(other._labelSettings)
        .map((settings: LabelViewSettings): LabelViewSettings =>
          settings.copy(),
        ),
      this._edgeSettings
        .byMergingAndOverwritingWith(other._edgeSettings)
        .map((settings: EdgeViewSettings): EdgeViewSettings => settings.copy()),
    );
  }

  /**
   * Checks the global values and validates every per-label and per-edge entry.
   *
   * @throws {ViewSettingsError} If a stored value or entry is invalid.
   */
  public validate(): void {
    const factorRange: Range = new Range({
      floor: 1,
      ceiling: 1000,
    });

    if (
      !Number.isFinite(this._compressRelationshipsWidthFactor) ||
      this._compressRelationshipsWidthFactor < factorRange.floor ||
      this._compressRelationshipsWidthFactor > factorRange.ceiling
    ) {
      throw new ViewSettingsError(
        `Relationship width factor must be between ${factorRange.floor.toString()} and ${factorRange.ceiling.toString()}.`,
      );
    }
    if (
      !Number.isFinite(this._growNodesBasedOnDegreeFactor) ||
      this._growNodesBasedOnDegreeFactor < factorRange.floor ||
      this._growNodesBasedOnDegreeFactor > factorRange.ceiling
    ) {
      throw new ViewSettingsError(
        `Node growth factor must be between ${factorRange.floor.toString()} and ${factorRange.ceiling.toString()}.`,
      );
    }
    for (const settings of this._labelSettings.values()) {
      settings.validate();
    }
    for (const settings of this._edgeSettings.values()) {
      settings.validate();
    }
  }
}
