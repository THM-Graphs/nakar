import { ViewSettingsError } from './ViewSettingsError';

/** Visualization settings for a single node label. */
export class LabelViewSettings {
  private _radius: number;
  private _customRadius: boolean;
  private _colorIndex: number;
  private _titleProperty: string;
  private _customTitleProperty: boolean;

  /**
   * Creates settings with the supplied values or their defaults.
   *
   * @throws {ViewSettingsError} If a supplied value is invalid.
   */
  public constructor(
    radius: number = 40,
    customRadius: boolean = false,
    colorIndex: number = 0,
    titleProperty: string = '',
    customTitleProperty: boolean = false,
  ) {
    this._radius = radius;
    this._customRadius = customRadius;
    this._colorIndex = colorIndex;
    this._titleProperty = titleProperty;
    this._customTitleProperty = customTitleProperty;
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
  public get colorIndex(): number {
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
  public copy(): LabelViewSettings {
    return new LabelViewSettings(
      this.radius,
      this.customRadius,
      this.colorIndex,
      this.titleProperty,
      this.customTitleProperty,
    );
  }
}
