"""Sobe o jogo e abre no navegador. No Windows, basta dois cliques em jogar.cmd."""
import sys
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORTA = 8766  # fixa: o navegador guarda o save por endereço
URL = f'http://localhost:{PORTA}/'


class Servidor(ThreadingHTTPServer):
    allow_reuse_address = False  # no Windows, True deixaria dois servidores na mesma porta


class Jogo(SimpleHTTPRequestHandler):
    # O registro do Windows às vezes diz que .js é texto puro, e aí o navegador recusa os módulos
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


def ja_aberto():
    try:
        with urllib.request.urlopen(URL, timeout=2) as r:
            return b'<title>Abyss Deck</title>' in r.read()
    except OSError:
        return False


try:
    servidor = Servidor(('127.0.0.1', PORTA), partial(Jogo, directory=str(Path(__file__).resolve().parent)))
except OSError:
    if ja_aberto():
        webbrowser.open(URL)
        sys.exit()
    sys.exit(f'A porta {PORTA} está ocupada por outro programa.')

print(f'Abyss Deck em {URL}\nFeche esta janela para encerrar.', flush=True)
webbrowser.open(URL)
try:
    servidor.serve_forever()
except KeyboardInterrupt:
    pass
