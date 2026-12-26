import type { PROBLEMS } from '#config/problems.ts';

type ErrorCode = keyof typeof PROBLEMS;

export type { ErrorCode };
