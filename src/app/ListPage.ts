/** The two faces of the app: your own list, or one that was shared with you. */
export interface ListPage {
  readonly shared: boolean;
  render(): void;
  /** What the round button in the header does. */
  shareButtonPressed(): void;
}
