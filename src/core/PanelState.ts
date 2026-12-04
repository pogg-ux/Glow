/**
 * PanelState — which page the panel shows, whether it is open, and when it closes itself.
 *
 *  - Pages never advance on their own. "Next" moves forward one page; on the last page it stays put.
 *  - The panel hides itself 5 s after the last action (open, next, toggle, end of speech).
 *    While Glow is busy (reading the image, fetching or playing audio) the clock keeps restarting,
 *    so the panel never closes in the middle of a read.
 *  - Time comes from an injected clock, so tests use no real timers.
 */

export const DEFAULT_HIDE_AFTER_MS = 5000;

export class PanelState {
  private _pages: string[] = [];
  private _index = 0;
  private _visible = false;
  private lastActionAt = 0;

  constructor(
    private readonly now: () => number,
    private readonly hideAfterMs: number = DEFAULT_HIDE_AFTER_MS,
  ) {}

  get pages(): readonly string[] {
    return this._pages;
  }
  get index(): number {
    return this._index;
  }
  get visible(): boolean {
    return this._visible;
  }
  /** The page on screen, or "" when the panel is closed. */
  get text(): string {
    return this._visible ? (this._pages[this._index] ?? "") : "";
  }

  /** New text to show (page 1). visible = open it now, or keep it closed until the user asks. */
  setPages(pages: readonly string[], visible: boolean): void {
    this._pages = [...pages];
    this._index = 0;
    this._visible = visible && this._pages.length > 0;
    this.touch();
  }

  /** Forget the pages and close. */
  clear(): void {
    this._pages = [];
    this._index = 0;
    this._visible = false;
  }

  /** Open or close. Opening with nothing to show does nothing. Returns whether it is now open. */
  toggle(): boolean {
    if (this._visible) this._visible = false;
    else if (this._pages.length > 0) {
      this._visible = true;
      this.touch();
    }
    return this._visible;
  }

  hide(): void {
    this._visible = false;
  }

  /** Open (never closes). Nothing to show does nothing. Returns whether it is now open. */
  show(): boolean {
    if (!this._visible && this._pages.length > 0) {
      this._visible = true;
      this.touch();
    }
    return this._visible;
  }

  /**
   * "Next": one page forward. When the panel is closed it opens on the current page instead.
   * Returns true if what is on screen changed.
   */
  next(): boolean {
    if (this._pages.length === 0) return false;
    if (!this._visible) {
      this._visible = true;
      this.touch();
      return true;
    }
    this.touch();
    if (this._index + 1 >= this._pages.length) return false;
    this._index++;
    return true;
  }

  /** Show page `index` (0-based) if it exists and is not already shown. Returns true if the page changed. Does not open a closed panel. */
  goTo(index: number): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= this._pages.length || index === this._index) return false;
    this._index = index;
    this.touch();
    return true;
  }

  /** Something happened: restart the 5 s clock. */
  touch(): void {
    this.lastActionAt = this.now();
  }

  /**
   * Call every frame. busy = Glow is reading, fetching or speaking (keeps the panel open).
   * Returns true on the frame the panel closes itself.
   */
  tick(busy: boolean): boolean {
    if (!this._visible) return false;
    if (busy) {
      this.touch();
      return false;
    }
    if (this.now() - this.lastActionAt >= this.hideAfterMs) {
      this._visible = false;
      return true;
    }
    return false;
  }
}
