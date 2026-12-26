INSERT INTO networks (
  network, country_code, country_name, city, latitude, longitude, accuracy_km
) VALUES
  ('192.0.2.0/24', 'GE', 'Georgia', 'Kobuleti', '41.821', '41.779', '50'),
  ('192.0.2.128/25', 'GE', 'Georgia', 'Tbilisi', '41.69', '44.83', '10'),
  ('2001:db8::/32', 'GE', 'Georgia', 'Kutaisi', '42.27', '42.70', NULL),
  ('198.51.100.1/32', 'GE', 'Georgia', NULL, NULL, NULL, NULL),
  ('198.51.100.2/32', 'JP', 'Japan', 'Tokyo', '35.68', '139.69', NULL),
  ('198.51.100.3/32', NULL, NULL, NULL, NULL, NULL, NULL),
  ('198.51.100.4/32', 'GE', 'Georgia', NULL, '50', '10', NULL);

INSERT INTO cities (country_code, name, latitude, longitude, area_km2) VALUES
  ('GE', 'Kobuleti', '41.821', '41.779', '10'),
  ('GE', 'Batumi', '41.6168', '41.6367', '65'),
  ('GE', 'Tbilisi', '41.69143', '44.83412', '504'),
  ('GE', 'Kutaisi', '42.2679', '42.6946', '68'),
  ('TR', 'Foreign', '41.82', '41.78', '600');
