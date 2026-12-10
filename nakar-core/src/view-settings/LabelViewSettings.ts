import z from 'zod';
import { ViewSettingsError } from './ViewSettingsError';
import type { ColorIndex } from './ColorIndex';
import type { LabelViewSettingsPlain } from './LabelViewSettingsPlain';

/** Visualization settings for a single node label. */
export class LabelViewSettings {
  /** Schema for persisted view settings. */
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    radius: z.number().optional(),
    customRadius: z.boolean().optional(),
    colorIndex: z.literal([0, 1, 2, 3, 4, 5]).optional(),
    titleProperty: z.string().optional(),
    customTitleProperty: z.boolean().optional(),
  });

  private _radius: number;
  private _customRadius: boolean;
  private _colorIndex: ColorIndex;
  private _titleProperty: string;
  private _customTitleProperty: boolean;

  /**
   * Creates settings with the supplied values.
   *
   * @throws {ViewSettingsError} If a supplied value is invalid.
   */
  public constructor(data: {
    radius: number;
    customRadius: boolean;
    colorIndex: ColorIndex;
    titleProperty: string;
    customTitleProperty: boolean;
  }) {
    this._radius = data.radius;
    this._customRadius = data.customRadius;
    this._colorIndex = data.colorIndex;
    this._titleProperty = data.titleProperty;
    this._customTitleProperty = data.customTitleProperty;
    this.validate();
  }

  /** Stored node radius. */
  public get radius(): number {
    return this._radius;
  }

  /** Whether the stored radius overrides the default. */
  public get customRadius(): boolean {
    return this._customRadius;
  }

  /** Stored color preset index. */
  public get colorIndex(): ColorIndex {
    return this._colorIndex;
  }

  /** Property used for a custom node title. */
  public get titleProperty(): string {
    return this._titleProperty;
  }

  /** Whether the stored property overrides automatic title selection. */
  public get customTitleProperty(): boolean {
    return this._customTitleProperty;
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set radius(value: number) {
    const previous: number = this._radius;
    this._radius = value;
    try {
      this.validate();
    } catch (error) {
      this._radius = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set customRadius(value: boolean) {
    const previous: boolean = this._customRadius;
    this._customRadius = value;
    try {
      this.validate();
    } catch (error) {
      this._customRadius = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set colorIndex(value: ColorIndex) {
    const previous: ColorIndex = this._colorIndex;
    this._colorIndex = value;
    try {
      this.validate();
    } catch (error) {
      this._colorIndex = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set titleProperty(value: string) {
    const previous: string = this._titleProperty;
    this._titleProperty = value;
    try {
      this.validate();
    } catch (error) {
      this._titleProperty = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set customTitleProperty(value: boolean) {
    const previous: boolean = this._customTitleProperty;
    this._customTitleProperty = value;
    try {
      this.validate();
    } catch (error) {
      this._customTitleProperty = previous;
      throw error;
    }
  }

  /** Creates settings with the default radius, color and title selection. */
  public static default(): LabelViewSettings {
    return new LabelViewSettings({
      radius: 40,
      customRadius: false,
      colorIndex: 0,
      titleProperty: '',
      customTitleProperty: false,
    });
  }

  /** Restores persisted settings and fills missing values with defaults. */
  public static fromPlain(data: LabelViewSettingsPlain): LabelViewSettings {
    const defaults: LabelViewSettings = LabelViewSettings.default();
    return new LabelViewSettings({
      radius: data.radius ?? defaults.radius,
      customRadius: data.customRadius ?? defaults.customRadius,
      colorIndex: data.colorIndex ?? defaults.colorIndex,
      titleProperty: data.titleProperty ?? defaults.titleProperty,
      customTitleProperty:
        data.customTitleProperty ?? defaults.customTitleProperty,
    });
  }

  /** Serializes settings to the persisted representation. */
  public toPlain(): LabelViewSettingsPlain {
    return {
      radius: this.radius,
      customRadius: this.customRadius,
      colorIndex: this.colorIndex,
      titleProperty: this.titleProperty,
      customTitleProperty: this.customTitleProperty,
    };
  }

  /**
   * Checks that all stored settings are valid.
   *
   * @throws {ViewSettingsError} If a stored value is invalid.
   */
  public validate(): void {
    if (!Number.isFinite(this._radius) || this._radius <= 0) {
      throw new ViewSettingsError(
        'Node radius must be a positive finite number.',
      );
    }
  }

  /** Returns an independent copy of these settings. */
  public copy(): LabelViewSettings {
    return new LabelViewSettings({
      radius: this.radius,
      customRadius: this.customRadius,
      colorIndex: this.colorIndex,
      titleProperty: this.titleProperty,
      customTitleProperty: this.customTitleProperty,
    });
  }
}
