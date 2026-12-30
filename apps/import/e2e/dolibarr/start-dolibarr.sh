#!/usr/bin/env bash
# Host MariaDB (0.0.0.0:3306) + Dolibarr web (host network :80). See README.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

if ! sudo mariadb -e "SELECT 1" >/dev/null 2>&1; then
  echo "start-dolibarr: starting host MariaDB..."
  sudo mkdir -p /run/mysqld && sudo chown mysql:mysql /run/mysqld
  if ! pgrep -x mariadbd >/dev/null; then
    sudo mariadbd --bind-address=0.0.0.0 --user=mysql --datadir=/var/lib/mysql >/tmp/mariadb-e2e.log 2>&1 &
    sleep 3
  fi
  sudo mariadb -e "CREATE DATABASE IF NOT EXISTS dolidb;
    CREATE USER IF NOT EXISTS 'dolidbuser'@'%' IDENTIFIED BY 'dolidbpass';
    GRANT ALL ON dolidb.* TO 'dolidbuser'@'%';
    FLUSH PRIVILEGES;" 2>/dev/null || true
fi

cd "$ROOT"
if ! sudo docker compose ps --status running 2>/dev/null | grep -q web; then
  sudo docker compose up -d
  for _ in $(seq 1 120); do
    curl -sf -m2 http://127.0.0.1/ >/dev/null && break
    sleep 2
  done
fi
curl -sf -m3 http://127.0.0.1/ >/dev/null || { echo "start-dolibarr: HTTP not ready"; exit 1; }
bash "$ROOT/setup-dolibarr.sh"