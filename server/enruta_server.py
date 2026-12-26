#!/usr/bin/env python3
"""Servidor de sincronización de EnRuta. Solo librería estándar; escucha en 127.0.0.1 detrás de un proxy HTTPS."""
import hashlib, hmac, json, os, sqlite3, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB = os.environ.get('ENRUTA_DB', '/var/lib/enruta/enruta.db')
ORIGIN = os.environ.get('ENRUTA_ORIGIN', 'https://tomasg07.github.io')
HOST = os.environ.get('ENRUTA_HOST', '127.0.0.1')
PORT = int(os.environ.get('ENRUTA_PORT', '8787'))
MAX_BODY = 25 * 1024 * 1024
MAX_FALLOS, BLOQUEO = 5, 15 * 60
candado = threading.Lock()


def abrir():
    con = sqlite3.connect(DB, timeout=10)
    con.executescript('''
      create table if not exists conf(k text primary key, v text);
      create table if not exists reg(k text primary key, d text, v integer not null);
      create table if not exists hist(k text, d text, v integer, t integer);
      create index if not exists reg_v on reg(v);''')
    return con


def leer(con, k, defecto=None):
    fila = con.execute('select v from conf where k=?', (k,)).fetchone()
    return fila[0] if fila else defecto


def poner(con, k, v):
    con.execute('insert into conf values(?,?) on conflict(k) do update set v=excluded.v', (k, str(v)))


def derivar(pin, sal):
    return hashlib.scrypt(pin.encode(), salt=bytes.fromhex(sal), n=2**14, r=8, p=1).hex()


def cambiar_pin(pin):
    if not (pin.isdigit() and len(pin) >= 6):
        sys.exit('El PIN debe tener al menos 6 dígitos.')
    with abrir() as con:
        sal = os.urandom(16).hex()
        poner(con, 'sal', sal)
        poner(con, 'pin', derivar(pin, sal))
        poner(con, 'fallos', 0)
        poner(con, 'hasta', 0)


def sincronizar(cuerpo):
    """Devuelve (estado HTTP, respuesta). Se llama con el candado tomado."""
    pin, desde, cambios = str(cuerpo.get('pin', '')), int(cuerpo.get('desde', 0)), cuerpo.get('cambios', [])
    con = abrir()
    try:
        with con:
            if time.time() < float(leer(con, 'hasta', 0)):
                return 429, {'error': 'bloqueado'}
            guardado, sal = leer(con, 'pin'), leer(con, 'sal')
            if not guardado or not hmac.compare_digest(derivar(pin, sal), guardado):
                fallos = int(leer(con, 'fallos', 0)) + 1
                if fallos >= MAX_FALLOS:
                    poner(con, 'hasta', time.time() + BLOQUEO)
                    fallos = 0
                poner(con, 'fallos', fallos)
                return 401, {'error': 'pin'}
            poner(con, 'fallos', 0)
            version = con.execute('select coalesce(max(v),0) from reg').fetchone()[0]
            for c in cambios:
                k = str(c['k'])[:200]
                d = None if c.get('d') is None else json.dumps(c['d'], ensure_ascii=False)
                antes = con.execute('select d, v from reg where k=?', (k,)).fetchone()
                if antes and antes[0] == d:
                    continue
                if antes:  # se guarda lo anterior por si hay que recuperarlo
                    con.execute('insert into hist values(?,?,?,?)', (k, antes[0], antes[1], int(time.time())))
                version += 1
                con.execute('insert into reg values(?,?,?) on conflict(k) do update set d=excluded.d, v=excluded.v', (k, d, version))
            filas = con.execute('select k, d from reg where v>? order by v', (desde,)).fetchall()
            return 200, {'hasta': version, 'registros': [{'k': k, 'd': None if d is None else json.loads(d)} for k, d in filas]}
    finally:
        con.close()


class Manejador(BaseHTTPRequestHandler):
    timeout = 60

    def responder(self, estado, datos=None):
        cuerpo = b'' if datos is None else json.dumps(datos, ensure_ascii=False).encode()
        self.send_response(estado)
        self.send_header('Access-Control-Allow-Origin', ORIGIN)
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_OPTIONS(self):
        self.responder(204)

    def do_POST(self):
        if self.path.rstrip('/') != '/sync':
            return self.responder(404, {'error': 'no existe'})
        largo = int(self.headers.get('Content-Length') or 0)
        if not 0 < largo <= MAX_BODY:
            return self.responder(413, {'error': 'tamaño'})
        try:
            cuerpo = json.loads(self.rfile.read(largo))
            with candado:
                estado, datos = sincronizar(cuerpo)
        except (ValueError, KeyError, TypeError, AttributeError):
            estado, datos = 400, {'error': 'formato'}
        self.responder(estado, datos)


if __name__ == '__main__':
    if sys.argv[1:] == ['pin']:
        import getpass
        a = getpass.getpass('PIN nuevo (6 dígitos o más): ')
        if a != getpass.getpass('Repetilo: '):
            sys.exit('No coinciden.')
        cambiar_pin(a)
        print('PIN guardado.')
    else:
        abrir().close()
        ThreadingHTTPServer((HOST, PORT), Manejador).serve_forever()
