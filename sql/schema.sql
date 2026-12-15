CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS networks (
  network cidr PRIMARY KEY,
  country_code text CHECK (country_code ~ '^[A-Z]{2}$'),
  country_name text,
  city text,
  latitude float8 CHECK (latitude BETWEEN -90 AND 90),
  longitude float8 CHECK (longitude BETWEEN -180 AND 180),
  accuracy_km integer CHECK (accuracy_km >= 0)
);

CREATE INDEX IF NOT EXISTS ip_lookup ON networks USING spgist (network inet_ops);

CREATE TABLE IF NOT EXISTS cities (
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  name text NOT NULL CHECK (btrim(name) <> ''),
  latitude float8 NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude float8 NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  area_km2 float8 NOT NULL CHECK (area_km2 > 0 AND area_km2 < 'Infinity'),
  center geography(Point,4326) GENERATED ALWAYS AS
    (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography) STORED,
  PRIMARY KEY (country_code, name, latitude, longitude)
);

CREATE INDEX IF NOT EXISTS nearest ON cities USING gist (center);
