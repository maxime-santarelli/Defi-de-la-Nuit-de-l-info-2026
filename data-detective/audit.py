"""Journal SQLite append-only applicatif, chaîne HMAC vérifiable."""
import sqlite3, json, hmac, hashlib, os, secrets
from contextlib import closing, contextmanager
from pathlib import Path
from datetime import datetime, timezone

def canonical(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)

class Audit:

    def __init__(self, folder):
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        key = folder / 'audit.key'
        self.db = folder / 'audit.sqlite3'
        if not key.exists():
            if self.db.exists():
                raise RuntimeError('Clé du journal manquante.')
            try:
                fd = os.open(key, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 384)
                with os.fdopen(fd, 'wb') as f:
                    f.write(secrets.token_bytes(32))
            except FileExistsError:
                pass
        self.key = key.read_bytes()
        with self.connect() as c:
            c.execute('CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY, actor TEXT NOT NULL, payload TEXT NOT NULL, mac TEXT NOT NULL)')
            for op in ('UPDATE', 'DELETE'):
                c.execute(f"CREATE TRIGGER IF NOT EXISTS no_{op.lower()} BEFORE {op} ON audit BEGIN SELECT RAISE(ABORT,'append-only'); END")

    @contextmanager
    def connect(self):
        with closing(sqlite3.connect(self.db, timeout=10)) as connection, connection:
            yield connection

    def mac(self, prev, actor, payload):
        return hmac.new(self.key, canonical([prev, actor, payload]).encode(), hashlib.sha256).hexdigest()

    def append(self, actor, event):
        payload = canonical({'time': datetime.now(timezone.utc).isoformat(), **event})
        with self.connect() as c:
            c.execute('BEGIN IMMEDIATE')
            row = c.execute('SELECT mac FROM audit ORDER BY seq DESC LIMIT 1').fetchone()
            c.execute('INSERT INTO audit(actor,payload,mac) VALUES(?,?,?)', (actor, payload, self.mac(row[0] if row else '', actor, payload)))

    def history(self, actor):
        with self.connect() as c:
            rows = c.execute('SELECT seq,payload FROM audit WHERE actor=? ORDER BY seq DESC LIMIT 500', (actor,)).fetchall()
        return [{'seq': i, **json.loads(p)} for i, p in rows]

    def verify(self):
        prev = ''
        expected = 1
        with self.connect() as c:
            for seq, actor, payload, mac in c.execute('SELECT seq,actor,payload,mac FROM audit ORDER BY seq'):
                if seq != expected or not hmac.compare_digest(mac, self.mac(prev, actor, payload)):
                    return False
                prev = mac
                expected += 1
        return True
