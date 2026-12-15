WITH geo AS (
  SELECT *, ST_SetSRID(ST_MakePoint(longitude, latitude),4326)::geography AS origin
  FROM networks
  WHERE network >>= $1::inet
  ORDER BY masklen(network) DESC LIMIT 1
)
SELECT g.country_code, g.country_name, g.city, g.latitude, g.longitude, g.accuracy_km,
       c.name, c.latitude AS lat, c.longitude AS lon, c.km,
       CASE
         WHEN g.network IS NULL THEN 'GEOLOCATION_FAILED'
         WHEN g.country_code IS NULL THEN 'COUNTRY_NOT_FOUND'
         WHEN g.origin IS NULL THEN 'COORDINATES_NOT_FOUND'
         WHEN c.name IS NULL AND NOT EXISTS (
           SELECT FROM cities WHERE country_code = g.country_code
         ) THEN 'COUNTRY_NOT_SUPPORTED'
         WHEN c.name IS NULL THEN 'NO_NEARBY_BIG_CITY'
       END AS error
FROM (VALUES (1)) AS request(id)
LEFT JOIN geo g ON true
LEFT JOIN LATERAL (
  SELECT name, latitude, longitude, (center <-> g.origin) / 1000 AS km
  FROM cities
  WHERE country_code = g.country_code AND area_km2 >= $2 AND g.origin IS NOT NULL
  ORDER BY center <-> g.origin, name, latitude, longitude LIMIT 1
) c ON true;
