import { PROBLEMS } from '#config/problems.ts';
import type { ErrorCode } from '#types/error-code.ts';

const problem = (
  code: ErrorCode,
  requestId: string,
  metadata: Record<string, string>,
) => {
  const [status, title, detail] = PROBLEMS[code];

  const anchor = code.toLowerCase().replaceAll('_', '-');
  const retryable = status === 503;
  const details: Record<string, unknown>[] = [
    {
      '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
      domain: 'nearby-city.archoleat',
      reason: code,
      metadata,
    },
  ];

  if (retryable) {
    details.push({
      '@type': 'type.googleapis.com/google.rpc.RetryInfo',
      retryDelay: '1s',
    });
  }

  return {
    type: `https://github.com/archoleat/nearby-city#${anchor}`,
    title,
    status,
    detail,
    instance: `urn:uuid:${requestId}`,
    error: { code, message: detail, retryable, details },
  };
};

export { problem };
