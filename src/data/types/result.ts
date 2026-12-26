import type { ErrorCode } from '#types/error-code.ts';
import type { location } from '#utils/location.ts';

type Location = ReturnType<typeof location>;

type Result = {
  city: Location['city'];
} & (
  | {
      country: NonNullable<Location['country']>;
      error: null;
      nearestBigCity: NonNullable<Location['nearestBigCity']>;
      success: true;
    }
  | {
      country: Location['country'];
      error: { code: ErrorCode; message: string; retryable: boolean };
      nearestBigCity: null;
      success: false;
    }
);

export type { Result };
