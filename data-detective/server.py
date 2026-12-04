"""Serveur de démonstration local. Python standard uniquement."""
import argparse
import hashlib
import hmac
import json
import re
import secrets
import threading
from copy import deepcopy
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from urllib.parse import urlsplit
from validation import validate_rows
from detection import report
from calculation import calculate
from corrections import apply
from audit import Audit
from public_files import DETECTIVE_STATIC_FILES
BASE = Path(__file__).resolve().parent
MUSEUM = BASE.parent / 'memoria'
DEMO = json.loads((BASE / 'demo.json').read_text(encoding='utf-8'))
LOCK = threading.RLock()
MUSEUM_FILES = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/css/style.css': 'css/style.css',
    '/css/museum3d.css': 'css/museum3d.css',
    '/css/detective.css': 'css/detective.css',
    '/js/data.js': 'js/data.js',
    '/js/core.js': 'js/core.js',
    '/js/app.js': 'js/app.js',
    '/js/arcade.js': 'js/arcade.js',
    '/js/detective.js': 'js/detective.js',
    '/js/architecture.js': 'js/architecture.js',
    '/js/museum-navigation.js': 'js/museum-navigation.js',
    '/js/museum-shaders.js': 'js/museum-shaders.js',
    '/js/museum-textures.js': 'js/museum-textures.js',
    '/js/museum-scene.js': 'js/museum-scene.js',
    '/js/museum-canvas.js': 'js/museum-canvas.js',
    '/js/museum-renderer.js': 'js/museum-renderer.js',
    '/js/museum-map.js': 'js/museum-map.js',
    '/js/museum-controls.js': 'js/museum-controls.js',
    '/js/museum3d.js': 'js/museum3d.js',
}
MUSEUM_ASSET = re.compile(r'/assets/(?:[a-z][a-z0-9-]*\.(?:webp|js|glb)|events/[a-z][a-z0-9-]*\.webp)')
DETECTIVE_FILES = {
    '/detective/': 'index.html',
    '/detective/index.html': 'index.html',
    **{f'/detective/{filename}': filename for filename in DETECTIVE_STATIC_FILES},
}
STATIC_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.webp': 'image/webp',
    '.glb': 'model/gltf-binary',
}

class App:

    def __init__(self, folder):
        self.audit = Audit(folder)
        self.states = {}

    def state(self, actor):
        if actor not in self.states:
            if len(self.states) >= 1000:
                raise ValueError('Trop de sessions ; redémarrer le serveur de démo.')
            self.states[actor] = {'original': deepcopy(DEMO), 'rows': deepcopy(DEMO), 'result_id': secrets.token_hex(8), 'mode': 'demo', 'source_mode': 'demo', 'context': 'Catalogue complet de démonstration', 'revision': 0, 'logged': set(), 'decided': set()}
        return self.states[actor]

    def view(self, actor, s):
        r = report(s['rows'])
        r.update(result_id=s['result_id'], mode=s['mode'], revision=s['revision'], baseline=report(s['original'])['raw'], decided=list(s['decided']), context=s['context'])
        for a in r['anomalies']:
            k = (s['revision'], a['id'])
            if k not in s['logged']:
                self.event(actor, s, a, 'detected', '')
                s['logged'].add(k)
        return r

    def event(self, actor, s, a, decision, reason, *, counts=None):
        event = {'result_id': s['result_id'], 'revision': s['revision'], 'mode': s['mode'],
                 'context': s['context'], 'anomaly': a['title'], 'anomaly_id': a['id'],
                 'old': a['data'], 'new': a['proposal'], 'decision': decision,
                 'reason': reason, 'impact': a['impact']}
        if counts is not None:
            event['counts'] = counts
        self.audit.append(actor, event)

    def post(self, actor, path, p):
        s = self.state(actor)
        if path == '/api/load':
            rows = validate_rows(p.get('rows'))
            context = p.get('context', 'Chronologie de MÉMORIA')
            if not isinstance(context, str) or len(context) > 1000:
                raise ValueError('Contexte de filtrage invalide.')
            s.update(original=deepcopy(rows), rows=deepcopy(rows), result_id=secrets.token_hex(8), mode='snapshot', source_mode='snapshot', context=context, revision=0, logged=set(), decided=set())
        elif path == '/api/demo':
            s.update(original=deepcopy(DEMO), rows=deepcopy(DEMO), result_id=secrets.token_hex(8), mode='demo', source_mode='demo', context='Catalogue complet de démonstration', revision=0, logged=set(), decided=set())
        else:
            # Une révision seule ne suffit pas : un nouvel instantané repart à zéro.
            if p.get('result_id') != s['result_id'] or type(p.get('revision')) is not int or p['revision'] != s['revision']:
                raise ValueError('Vue périmée ; actualisez le résultat.')
            if path == '/api/simulate':
                action = p.get('action')
                i = p.get('index')
                if action == 'restore':
                    s['rows'] = deepcopy(s['original'])
                else:
                    if type(i) is not int or not 0 <= i < len(s['rows']):
                        raise ValueError('Sélectionnez une ligne valide.')
                    r = s['rows'][i]
                    if action == 'missing':
                        r.pop('title', None)
                    elif action == 'duplicate':
                        if len(s['rows']) >= 200:
                            raise ValueError('Limite de 200 lignes.')
                        s['rows'].append(deepcopy(r))
                    elif action == 'inconsistent':
                        r['era'] = 'future' if r.get('year', 2026) in range(2006, 2027) else 'real'
                        if type(r.get('year')) is not int or not 2006 <= r['year'] <= 2046:
                            r['year'], r['era'] = 2020, 'future'
                    elif action == 'range':
                        r['year'] = 2099
                    elif action == 'type':
                        r['year'] = 'inconnue'
                    elif action == 'contradiction':
                        if len(s['rows']) >= 200:
                            raise ValueError('Limite de 200 lignes.')
                        other = deepcopy(r)
                        other['title'] = 'Version contradictoire' if r.get('title') != 'Version contradictoire' else 'Autre version'
                        s['rows'].append(other)
                    else:
                        raise ValueError('Simulation inconnue.')
                s['mode'] = s['source_mode'] if action == 'restore' else 'simulation'
                s['revision'] += 1
                s['decided'] = set()
            elif path == '/api/decision':
                decision = p.get('decision')
                reason = p.get('reason')
                if decision not in ('accept', 'review') or not isinstance(reason, str) or (not 1 <= len(reason.strip()) <= 500):
                    raise ValueError('Décision et motif obligatoires (500 caractères maximum).')
                a = next((x for x in report(s['rows'])['anomalies'] if x['id'] == p.get('id')), None)
                if not a or a['id'] in s['decided']:
                    raise ValueError('Anomalie absente ou déjà traitée.')
                if decision == 'accept' and (not a['proposal']):
                    raise ValueError('Aucune correction proposée.')
                new = apply(s['rows'], a) if decision == 'accept' else None
                before = calculate(s['rows'])['value']
                counts = {
                    'before': before,
                    'estimated': before + a['impact'] if a['impact'] is not None else None,
                    'after': calculate(new)['value'] if new is not None else before,
                }
                self.event(actor, s, a, decision, reason.strip(), counts=counts)
                if new is not None:
                    s['rows'] = new
                    s['revision'] += 1
                    s['decided'] = set()
                else:
                    s['decided'].add(a['id'])
            else:
                raise ValueError('Action inconnue.')
        return self.view(actor, s)

class Handler(BaseHTTPRequestHandler):

    def response(self, status, body, mime='application/json; charset=utf-8', cookie=None, museum=False):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        for k, v in {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"}.items():
            if museum and k == 'Content-Security-Policy':
                v = v.replace(
                    "style-src 'self'",
                    "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                    "frame-src 'self' https://maxime-santarelli.github.io/Video-game-for-Kernel-Panic-Systems/",
                )
            self.send_header(k, v)
        if cookie:
            self.send_header('Set-Cookie', f'dd_session={cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000')
        self.end_headers()
        self.wfile.write(body)

    def json(self, status, obj, cookie=None):
        self.response(status, json.dumps(obj, ensure_ascii=False, allow_nan=False).encode(), cookie=cookie)

    def actor(self):
        c = SimpleCookie()
        c.load(self.headers.get('Cookie', ''))
        val = c.get('dd_session')
        token = val.value if val else ''

        def sign(t):
            return hmac.new(self.server.app.audit.key, ('session:' + t).encode(), hashlib.sha256).hexdigest()
        if re.fullmatch('[a-f0-9]{64}\\.[a-f0-9]{64}', token):
            t, mac = token.split('.')
            if hmac.compare_digest(sign(t), mac):
                return (t, None)
        t = secrets.token_hex(32)
        return (t, t + '.' + sign(t))

    def handle_api(self, post=False):
        path = urlsplit(self.path).path
        if self.headers.get('Host') not in self.server.allowed_hosts:
            return self.json(403, {'error': 'Hôte non autorisé.'})
        if post and (self.headers.get('Origin') not in self.server.allowed_origins or self.headers.get('Content-Type', '').split(';')[0] != 'application/json'):
            return self.json(403, {'error': 'Origine ou format interdit.'})
        try:
            actor, cookie = self.actor()
            app = self.server.app
            if post:
                n = int(self.headers.get('Content-Length', '0'))
                if not 0 < n <= 100000:
                    raise ValueError('Taille de requête invalide.')
                p = json.loads(self.rfile.read(n))
                if not isinstance(p, dict):
                    raise ValueError('Objet JSON attendu.')
                with LOCK:
                    data = app.post(actor, path, p)
            else:
                with LOCK:
                    if path == '/api/state':
                        data = app.view(actor, app.state(actor))
                    elif path == '/api/audit':
                        data = {'events': app.audit.history(actor), 'integrity': app.audit.verify()}
                    else:
                        return self.json(404, {'error': 'Route inconnue.'})
            self.json(200, data, cookie)
        except (ValueError, TypeError, OverflowError) as e:
            self.json(400, {'error': str(e)})
        except Exception as e:
            self.log_error('Erreur interne: %s', type(e).__name__)
            self.json(500, {'error': 'Erreur interne du serveur.'})

    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith('/api/'):
            return self.handle_api()
        if path in {'/', '/index.html'} and not (MUSEUM / 'index.html').is_file():
            self.send_response(302)
            self.send_header('Location', '/detective/')
            self.end_headers()
            return
        # Liste fermée : les fichiers privés et le code Python ne sont jamais servis.
        if path in MUSEUM_FILES:
            file, museum = MUSEUM / MUSEUM_FILES[path], True
        elif MUSEUM_ASSET.fullmatch(path):
            file = (MUSEUM / path[1:]).resolve()
            if not file.is_relative_to(MUSEUM / 'assets'):
                return self.json(404, {'error': 'Introuvable.'})
            museum = True
        elif path in DETECTIVE_FILES:
            file, museum = BASE / 'static' / DETECTIVE_FILES[path], False
        else:
            return self.json(404, {'error': 'Introuvable.'})
        if not file.is_file() or file.suffix not in STATIC_TYPES:
            return self.json(404, {'error': 'Introuvable.'})
        self.response(200, file.read_bytes(), STATIC_TYPES[file.suffix], museum=museum)

    def do_POST(self):
        self.handle_api(True)

def make_server(port=8080, folder=BASE / 'private'):
    s = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    s.app = App(folder)
    port = s.server_port
    s.allowed_hosts = {f'127.0.0.1:{port}', f'localhost:{port}'}
    s.allowed_origins = {'http://' + h for h in s.allowed_hosts}
    return s
if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--port', type=int, default=8080)
    a = p.parse_args()
    s = make_server(a.port)
    print(f'MÉMORIA + Data Detective : http://127.0.0.1:{s.server_port}', flush=True)
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        s.server_close()
