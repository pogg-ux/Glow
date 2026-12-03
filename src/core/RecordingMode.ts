/**
 * RecordingMode — the Preview-only black backdrop for video capture (key B).
 *
 * Off by default. It can only ever be on in the Lens Studio editor: on a device toggle() does nothing
 * and the backdrop is never even created. It holds no reading, panel or gesture state.
 */

export class RecordingMode {
  private _on = false;

  /** isEditor: true only in the Lens Studio Preview. Returns whether the backdrop should now be shown. */
  toggle(isEditor: boolean): boolean {
    if (!isEditor) {
      this._on = false;
      return false;
    }
    this._on = !this._on;
    return this._on;
  }

  get on(): boolean {
    return this._on;
  }
}
