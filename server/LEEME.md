# Servidor de EnRuta

1. DNS: un registro A (por ejemplo `datos.tudominio`) hacia la IP pública del servidor.
2. En el servidor:

       git clone -b primera-version https://github.com/TomasG07/enruta-asamblea
       cd enruta-asamblea/server
       sudo sh instalar.sh

3. Falta poner HTTPS delante de `127.0.0.1:8787` (depende del proxy que ya tenga el servidor).
4. En la app: Ajustes → Conectar al servidor.

Cambiar el PIN: `sudo -u enruta python3 /opt/enruta/enruta_server.py pin`
