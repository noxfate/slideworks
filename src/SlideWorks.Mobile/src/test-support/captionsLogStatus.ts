// The speaker's log status as the server sends it (GET /api/decks/{id}/captions/log), from the contract's sample.
import captionsLogStatusJson from '../../../contracts/screens/captions-log-status.json';

export type CaptionsLogStatus = { logging: boolean };

export const captionsLogStatus: CaptionsLogStatus =
  captionsLogStatusJson satisfies CaptionsLogStatus;

export const aCaptionsLogStatus = (
  overrides: Partial<CaptionsLogStatus> = {},
): CaptionsLogStatus => ({
  ...captionsLogStatus,
  ...overrides,
});
