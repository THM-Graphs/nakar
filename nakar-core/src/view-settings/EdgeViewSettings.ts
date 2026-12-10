import { ViewSettingsError } from './ViewSettingsError';

/** Visualization settings for a single edge type. */
export class EdgeViewSettings {
  private _width: number;
  private _customWidth: boolean;
  private _colorIndex: number;
  private _customColor: boolean;

  /**
   * Creates settings with the supplied values or their defaults.
   *
   * @throws {ViewSettingsError} If a supplied value is invalid.
   */
  public constructor(
    width: number = 2,
    customWidth: boolean = false,
    colorIndex: number = 0,
    customColor: boolean = false,
  ) {
    this._width = width;
    this._customWidth = customWidth;
    this._colorIndex = colorIndex;
    this._customColor = customColor;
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
  public get colorIndex(): number {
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
  public set colorIndex(value: number) {
    const previous: number = this._colorIndex;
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
    if (
      !Number.isInteger(this._colorIndex) ||
      this._colorIndex < 0 ||
      this._colorIndex > 5
    ) {
      throw new ViewSettingsError(
        'Color index must be an integer between 0 and 5.',
      );
    }
  }

  /** Returns an independent copy of these settings. */
  public copy(): EdgeViewSettings {
    return new EdgeViewSettings(
      this.width,
      this.customWidth,
      this.colorIndex,
      this.customColor,
    );
  }
}
