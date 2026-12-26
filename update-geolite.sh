#!/bin/sh
# Host cron entry point. Keep the netrc file outside the project.
set -eu

cd "$(dirname "$0")"

: "${MAXMIND_NETRC:?Set MAXMIND_NETRC to the absolute path of a private netrc file}"

umask 077

stage=$(mktemp -d)

trap 'rm -rf "$stage"' EXIT

curl --fail --silent --show-error --location --proto '=https' \
  --netrc-file "$MAXMIND_NETRC" --max-time 600 --retry 2 \
  'https://download.maxmind.com/geoip/databases/GeoLite2-City-CSV/download?suffix=zip' \
  --output "$stage/db.zip"

for part in Locations-en Blocks-IPv4 Blocks-IPv6; do
  file="GeoLite2-City-$part.csv"

  unzip -p "$stage/db.zip" "*/$file" > "$stage/$file"

  test -s "$stage/$file"
done

cp private/cities.csv "$stage/cities.csv"

# Import with the host user's UID so the temporary files can stay private.
docker compose run --rm --no-deps --user "$(id -u):$(id -g)" \
  -v "$stage:/snapshot:ro" import node src/import.ts /snapshot --maxmind
