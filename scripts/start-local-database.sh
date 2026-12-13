#!/usr/bin/env bash
# starts a private postgres for development, kept in .local/postgres.
# it listens on port 5433 so it never clashes with another postgres on this mac.
set -euo pipefail

# postgres on macos refuses to start without a locale set
export LC_ALL="${LC_ALL:-en_US.UTF-8}"

data_folder="$(cd "$(dirname "$0")/.." && pwd)/.local/postgres"

# first run: create the database folder
if [ ! -f "$data_folder/PG_VERSION" ]; then
  mkdir -p "$data_folder"
  initdb --username=sentportal --auth=trust --encoding=UTF8 "$data_folder" > /dev/null
  echo "created a new development database folder"
fi

# start it, unless it's already running
if ! pg_ctl -D "$data_folder" status > /dev/null 2>&1; then
  pg_ctl -D "$data_folder" -o "-p 5433 -k /tmp" -l "$data_folder/server.log" -w start > /dev/null
fi

# make sure the sentportal database exists
if ! psql --host=localhost --port=5433 --username=sentportal -d postgres -tAc "select 1 from pg_database where datname = 'sentportal'" | grep -q 1; then
  createdb --host=localhost --port=5433 --username=sentportal sentportal
fi

echo "development database running on localhost:5433"
