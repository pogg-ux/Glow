/**
 * GlowCommands — the one list of things the user can ask Glow to do.
 *
 * Keys, hand gestures and voice all end up as one of these. The lens has one
 * handler per command, so every input path does exactly the same thing.
 */

export const GlowCommand = {
  /** Read the text in view aloud. */
  READ: "READ",
  /** Show the panel if hidden, hide it if shown. */
  TOGGLE_PANEL: "TOGGLE_PANEL",
  /** Go to the next page of text in the panel. */
  NEXT_PAGE: "NEXT_PAGE",
  /** Open the panel on the current text (does nothing if it is already open or nothing was read). */
  SHOW_PANEL: "SHOW_PANEL",
  /** Hide the panel now. */
  HIDE_PANEL: "HIDE_PANEL",
  /** Stop speaking right now. */
  STOP: "STOP",
  /** "Say it simpler": plain-language version of the last text read (numbers must survive). */
  SIMPLIFY: "SIMPLIFY",
  /** "What does [word] mean?": one plain sentence, then the word again slowly. Voice carries the word; the key picks one. */
  WORD_HELP: "WORD_HELP",
  /** Space, while the hard-words list is open: pick the highlighted word (voice: say its number). */
  WORD_PICK: "WORD_PICK",
  /** "Original": back to the verbatim text. */
  ORIGINAL: "ORIGINAL",
} as const;

export type GlowCommand = (typeof GlowCommand)[keyof typeof GlowCommand];

export type CommandHandler = (command: GlowCommand) => void;
