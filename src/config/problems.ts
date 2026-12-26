const PROBLEMS = {
  COORDINATES_NOT_FOUND: [
    404,
    'Coordinates unavailable',
    'The matching network has no usable coordinates.',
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
  DATABASE_UNAVAILABLE: [
    503,
    'Database unavailable',
    'The location database is temporarily unavailable. Try again later.',
  ],
  DUPLICATE_IP: [
    400,
    'Ambiguous IP address',
    'Specify the ip query parameter only once.',
  ],
  GEOLOCATION_FAILED: [
    404,
    'Network not found',
    'The IP address does not match a network in the current dataset.',
  ],
  INTERNAL_ERROR: [
    500,
    'Internal error',
    'An unexpected error occurred. Contact the operator with the request ID.',
  ],
  INVALID_IP: [
    400,
    'Invalid IP address',
    'Provide a single IPv4 or IPv6 address without a port, prefix or zone.',
  ],
  LOOKUP_TIMEOUT: [
    503,
    'Lookup timed out',
    'The lookup exceeded its time budget. Try again later.',
  ],
  METHOD_NOT_ALLOWED: [
    405,
    'Method not allowed',
    'Use GET to resolve an IP address.',
  ],
  MISSING_IP: [400, 'Missing IP address', 'Provide the ip query parameter.'],
  NO_NEARBY_BIG_CITY: [
    404,
    'No qualifying city',
    'No city in the detected country meets the configured minimum area.',
  ],
  PRIVATE_IP: [
    400,
    'Local IP address',
    'Private, loopback and link-local addresses cannot be geolocated.',
  ],
  ROUTE_NOT_FOUND: [404, 'Route not found', 'Use the /v1/resolve endpoint.'],
  UNSUPPORTED_IP: [
    400,
    'Unsupported IP address',
    'Use a unicast address assigned to a host.',
  ],
} as const;

export { PROBLEMS };
