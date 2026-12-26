const PROBLEMS = {
  MISSING_IP: [400, 'Missing IP address', 'Provide the ip query parameter.'],
  DUPLICATE_IP: [
    400,
    'Ambiguous IP address',
    'Specify the ip query parameter only once.',
  ],
  INVALID_IP: [
    400,
    'Invalid IP address',
    'Provide a single IPv4 or IPv6 address without a port, prefix or zone.',
  ],
  PRIVATE_IP: [
    400,
    'Local IP address',
    'Private, loopback and link-local addresses cannot be geolocated.',
  ],
  UNSUPPORTED_IP: [
    400,
    'Unsupported IP address',
    'Use a unicast address assigned to a host.',
  ],
  METHOD_NOT_ALLOWED: [
    405,
    'Method not allowed',
    'Use GET to resolve an IP address.',
  ],
  ROUTE_NOT_FOUND: [404, 'Route not found', 'Use the /v1/resolve endpoint.'],
  GEOLOCATION_FAILED: [
    404,
    'Network not found',
    'The IP address does not match a network in the current dataset.',
  ],
  COUNTRY_NOT_FOUND: [
    404,
    'Country unknown',
    'The matching network has no country code.',
  ],
  COUNTRY_NOT_SUPPORTED: [
    404,
    'Country not supported',
    'The city dataset has no entries for this country.',
  ],
  COORDINATES_NOT_FOUND: [
    404,
    'Coordinates unavailable',
    'The matching network has no usable coordinates.',
  ],
  NO_NEARBY_BIG_CITY: [
    404,
    'No qualifying city',
    'No city in the detected country meets the configured minimum area.',
  ],
  LOOKUP_TIMEOUT: [
    503,
    'Lookup timed out',
    'The lookup exceeded its time budget. Try again later.',
  ],
  DATABASE_UNAVAILABLE: [
    503,
    'Database unavailable',
    'The location database is temporarily unavailable. Try again later.',
  ],
  INTERNAL_ERROR: [
    500,
    'Internal error',
    'An unexpected error occurred. Contact the operator with the request ID.',
  ],
} as const;

export { PROBLEMS };
