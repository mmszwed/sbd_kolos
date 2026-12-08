#!/bin/zsh
set -eu
unsetopt BG_NICE

cd -- "${0:A:h}"
url=http://localhost:8765
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
for attempt in {1..30}; do
  if ! kill -0 "$server_pid" 2>/dev/null; then
    print -u2 'Serwer quizu się nie uruchomił. Sprawdź komunikat powyżej.'
    exit 1
  fi
  if curl --silent --fail --max-time 1 "$url/" >/dev/null; then
    print "Quiz SQL działa pod $url. Zatrzymasz go klawiszami Ctrl+C."
    open "$url"
    wait "$server_pid"
    exit
  fi
  sleep 0.1
done
print -u2 'Serwer quizu nie odpowiedział na czas.'
exit 1
