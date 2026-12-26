#!/bin/sh
# Instala el servidor de EnRuta como servicio. Uso: sudo sh instalar.sh
set -e
[ "$(id -u)" = 0 ] || { echo "Ejecutá con: sudo sh instalar.sh"; exit 1; }
cd "$(dirname "$0")"
command -v python3 >/dev/null || { echo "Falta python3"; exit 1; }
id enruta >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin enruta
install -d -o enruta -g enruta -m 700 /var/lib/enruta
install -d /opt/enruta
install -m 644 enruta_server.py /opt/enruta/
cat > /etc/systemd/system/enruta.service <<'UNIT'
[Unit]
Description=EnRuta sincronizacion
After=network.target
[Service]
User=enruta
ExecStart=/usr/bin/env python3 /opt/enruta/enruta_server.py
Restart=always
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/enruta
[Install]
WantedBy=multi-user.target
UNIT
# Respaldo diario; se conservan 14
cat > /etc/cron.daily/enruta-respaldo <<'CRON'
#!/bin/sh
python3 - <<'PY'
import sqlite3, glob, os, time
a = sqlite3.connect('/var/lib/enruta/enruta.db')
b = sqlite3.connect('/var/lib/enruta/respaldo-' + time.strftime('%Y%m%d') + '.db')
a.backup(b); b.close(); a.close()
for f in sorted(glob.glob('/var/lib/enruta/respaldo-*.db'))[:-14]: os.remove(f)
PY
CRON
chmod 755 /etc/cron.daily/enruta-respaldo
su -s /bin/sh enruta -c 'python3 /opt/enruta/enruta_server.py pin'
systemctl daemon-reload
systemctl enable --now enruta
systemctl restart enruta
echo
echo "Listo. El servidor escucha en 127.0.0.1:8787"
echo "Programas que ya usan los puertos 80 y 443 (mandale esto a Claude para el HTTPS):"
ss -ltnp | grep -E ':(80|443) ' || echo "  ninguno"
command -v docker >/dev/null && docker ps --format '  {{.Names}} · {{.Image}} · {{.Ports}}'
