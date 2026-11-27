#!/usr/bin/env bash
# =============================================================================
# Sets the sample data of the development database.
# -----------------------------------------------------------------------------
# The seeds build the school of the demo: its courses, its subjects, its
# people, its periods and its grades. This script adds the day-to-day of a
# teacher and a student: the tasks that are handed in, the evaluations that
# are answered and the material that is posted.
#
# It is the script to run when the panel of the teacher or the panel of the
# student comes up empty.
#
# Usage:
#   ./scripts/dev-sample-data.sh        # add the sample data
#
# The database is the one of `scripts/dev-db.sh`: the container
# `lumen-dev-db`, the port 55440 and the database `lumen_dev`. They can be
# changed with the same environment variables.
# =============================================================================

set -euo pipefail

CONTAINER="${LUMEN_DB_CONTAINER:-lumen-dev-db}"
PORT="${LUMEN_DB_PORT:-55440}"
DB="${LUMEN_DB_NAME:-lumen_dev}"
PASSWORD="${LUMEN_DB_PASSWORD:-postgres}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "El contenedor de la base de desarrollo no está en marcha." >&2
  echo "Levántalo con ./scripts/dev-db.sh up" >&2
  exit 1
fi

docker exec -i "$CONTAINER" psql -U postgres -d "$DB" -q -v ON_ERROR_STOP=1 -f - \
  < "$HERE/dev-sample-data.sql" >/dev/null

echo "Los datos de ejemplo quedaron listos."
echo "  Docente:    docente01@sagcor.edu.co / lumen-dev"
echo "  Estudiante: estudiante001@sagcor.edu.co / lumen-dev"
