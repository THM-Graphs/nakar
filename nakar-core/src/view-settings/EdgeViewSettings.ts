import z from 'zod';
import { ViewSettingsError } from './ViewSettingsError';
import type { ColorIndex } from './ColorIndex';
import type { EdgeViewSettingsPlain } from './EdgeViewSettingsPlain';

/** Visualization settings for a single edge type. */
export class EdgeViewSettings {
  /** Schema for persisted view settings. */
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    width: z.number().optional(),
    customWidth: z.boolean().optional(),
    colorIndex: z.literal([0, 1, 2, 3, 4, 5]).optional(),
    customColor: z.boolean().optional(),
  });

  private _width: number;
  private _customWidth: boolean;
  private _colorIndex: ColorIndex;
  private _customColor: boolean;

  /**
   * Creates settings with the supplied values.
   *
   * @throws {ViewSettingsError} If a supplied value is invalid.
   */
  public constructor(data: {
    width: number;
    customWidth: boolean;
    colorIndex: ColorIndex;
    customColor: boolean;
  }) {
    this._width = data.width;
    this._customWidth = data.customWidth;
    this._colorIndex = data.colorIndex;
    this._customColor = data.customColor;
    this.validate();
  }

  /** Stored edge width. */
  public get width(): number {
    return this._width;
  }

  /** Whether the stored width overrides the default. */
  public get customWidth(): boolean {
    return this._customWidth;
  }

  /** Stored color preset index. */
  public get colorIndex(): ColorIndex {
    return this._colorIndex;
  }

  /** Whether the stored color overrides automatic coloring. */
  public get customColor(): boolean {
    return this._customColor;
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set width(value: number) {
    const previous: number = this._width;
    this._width = value;
    try {
      this.validate();
    } catch (error) {
      this._width = previous;
      throw error;
    }
  }

  /** @throws {ViewSettingsError} If the supplied value is invalid. */
  public set customWidth(value: boolean) {
    const previous: boolean = this._customWidth;
    this._customWidth = value;
    try {
      this.validate();
    } catch (error) {
      this._customWidth = previous;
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
  public set customColor(value: boolean) {
    const previous: boolean = this._customColor;
    this._customColor = value;
    try {
      this.validate();
    } catch (error) {
      this._customColor = previous;
      throw error;
    }
  }

  /** Creates settings with the default edge width and automatic styling. */
  public static default(): EdgeViewSettings {
    return new EdgeViewSettings({
      width: 2,
      customWidth: false,
      colorIndex: 0,
      customColor: false,
    });
  }

  /** Restores persisted settings and fills missing values with defaults. */
  public static fromPlain(data: EdgeViewSettingsPlain): EdgeViewSettings {
    const defaults: EdgeViewSettings = EdgeViewSettings.default();
    return new EdgeViewSettings({
      width: data.width ?? defaults.width,
      customWidth: data.customWidth ?? defaults.customWidth,
      colorIndex: data.colorIndex ?? defaults.colorIndex,
      customColor: data.customColor ?? defaults.customColor,
    });
  }

  /** Serializes settings to the persisted representation. */
  public toPlain(): EdgeViewSettingsPlain {
    return {
      width: this.width,
      customWidth: this.customWidth,
      colorIndex: this.colorIndex,
      customColor: this.customColor,
    };
  }

  /**
   * Checks that all stored settings are valid.
   *
   * @throws {ViewSettingsError} If a stored value is invalid.
   */
  public validate(): void {
    if (!Number.isFinite(this._width) || this._width <= 0) {
      throw new ViewSettingsError(
        'Edge width must be a positive finite number.',
      );
    }
  }

  /** Returns an independent copy of these settings. */
  public copy(): EdgeViewSettings {
    return new EdgeViewSettings({
      width: this.width,
      customWidth: this.customWidth,
      colorIndex: this.colorIndex,
      customColor: this.customColor,
    });
  }
}
