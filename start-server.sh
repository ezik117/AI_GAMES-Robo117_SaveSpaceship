#!/usr/bin/env sh
set -eu

cd "$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
port=${1:-8080}
if [ ! -r dist/index.html ]; then
    printf '%s\n' 'Сначала экспортируйте игру в dist.' >&2
    exit 1
fi

printf 'На этом компьютере  http://localhost:%s/\n' "$port"
if command -v hostname >/dev/null 2>&1; then
    for address in $(hostname -I 2>/dev/null || true); do
        case "$address" in
            *:*) ;;
            *) printf 'В локальной сети    http://%s:%s/\n' "$address" "$port" ;;
        esac
    done
fi
exec python3 -u -m http.server "$port" --bind 0.0.0.0 --directory dist
