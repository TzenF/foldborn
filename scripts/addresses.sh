#!/bin/sh
# Lists the addresses of this computer on its networks, one per line, the ordinary ones (IPv4) first. `make up` runs it
# on the computer itself: from inside Docker, nobody can know them.
if command -v ip >/dev/null 2>&1; then
  ip -o address show scope global | awk '
    $2 ~ /^(lo|docker|br-|veth|virbr|tun|tap|wg)/ || /deprecated|temporary/ { next }
    { sub(/\/.*/, "", $4); if ($3 == "inet") short = short $4 "\n"; else long = long $4 "\n" }
    END { printf "%s%s", short, long }'
else
  # macOS: enN are the real networks, and bridge100 the Wi-Fi that the computer creates itself.
  ifconfig | awk '
    /^[a-z]/ { kept = $1 ~ /^(en|bridge)[0-9]+:/ }
    !kept || /deprecated|temporary/ { next }
    $1 == "inet" && $2 !~ /^169\.254\./ { short = short $2 "\n" }
    $1 == "inet6" && $2 ~ /^[23f]/ && $2 !~ /^fe80/ { long = long $2 "\n" }
    END { printf "%s%s", short, long }'
fi
