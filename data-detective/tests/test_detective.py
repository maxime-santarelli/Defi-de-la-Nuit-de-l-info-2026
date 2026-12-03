import unittest, tempfile, sqlite3, threading, json, http.client
from copy import deepcopy
from pathlib import Path
from detection import report
from validation import validate_rows
from server import App, DEMO, MUSEUM, make_server
from audit import Audit

class Engine(unittest.TestCase):

    def test_baseline(self):
        r = report(DEMO)
        self.assertEqual(r['raw']['value'], 17)
        self.assertEqual(r['quality'], 100)

    def test_duplicate(self):
        rows = deepcopy(DEMO) + [deepcopy(DEMO[-1])]
        r = report(rows)
        self.assertEqual((r['raw']['value'], r['estimate']['value'], r['delta']), (18, 17, -1))
        self.assertEqual(len(rows), 18)

    def test_each_anomaly(self):
        for value, kind in [(None, 'missing'), ('x', 'type'), (True, 'type'), (2099, 'range')]:
            with self.subTest(kind=kind):
                rows = deepcopy(DEMO)
                rows[0]['year'] = value
                a = report(rows)['anomalies'][0]
                self.assertEqual(a['type'], kind)
                self.assertIsNone(a['proposal'])
        rows = deepcopy(DEMO)
        rows.append({**rows[0], 'title': 'Version contradictoire'})
        r = report(rows)
        self.assertEqual([a['type'] for a in r['anomalies']], ['contradiction'] * 2)

    def test_era(self):
        rows = deepcopy(DEMO)
        rows[0]['era'] = 'future'
        self.assertEqual(report(rows)['anomalies'][0]['type'], 'inconsistent')

    def test_empty(self):
        self.assertEqual(report([])['raw']['value'], 0)

    def test_validation(self):
        for x in [[{'year': float('nan')}], [{'evil': '<script>'}], [{'id': []}], [None], [{}] * 201]:
            with self.assertRaises(ValueError):
                validate_rows(x)

class Workflow(unittest.TestCase):

    def test_workflow(self):
        with tempfile.TemporaryDirectory() as d:
            app = App(d)
            s = app.view('actor', app.state('actor'))
            s = app.post('actor', '/api/simulate', {'action': 'duplicate', 'index': 3, 'revision': 0, 'result_id': s['result_id']})
            a = s['anomalies'][0]
            with self.assertRaises(ValueError):
                app.post('actor', '/api/decision', {'revision': 1, 'result_id': s['result_id'], 'id': a['id'], 'decision': 'accept', 'reason': ''})
            s = app.post('actor', '/api/decision', {'revision': 1, 'result_id': s['result_id'], 'id': a['id'], 'decision': 'accept', 'reason': 'Doublon confirmé'})
            self.assertEqual(s['raw']['value'], 17)
            self.assertEqual(DEMO[-1]['year'], 2046)
            self.assertEqual(len(Audit(d).history('actor')), 2)
            self.assertTrue(Audit(d).verify())
            self.assertEqual(Audit(d).history('other'), [])
            with self.assertRaises(sqlite3.DatabaseError):
                with app.audit.connect() as c:
                    c.execute('DELETE FROM audit')
            s = app.post('actor', '/api/simulate', {'action': 'missing', 'index': 0, 'revision': 2, 'result_id': s['result_id']})
            a = s['anomalies'][0]
            s = app.post('actor', '/api/decision', {'revision': 3, 'result_id': s['result_id'], 'id': a['id'], 'decision': 'review', 'reason': 'Source nécessaire'})
            self.assertIn(a['id'], s['decided'])
            self.assertEqual(s['unresolved'], 1)
            s = app.post('actor', '/api/simulate', {'action': 'restore', 'revision': 3, 'result_id': s['result_id']})
            self.assertEqual(s['rows'], DEMO)

    def test_filtered_snapshot(self):
        with tempfile.TemporaryDirectory() as d:
            app = App(d)
            rows = [r for r in DEMO if r['era'] == 'real']
            snapshot = app.post('actor', '/api/load', {'rows': rows, 'context': 'Archives réelles'})
            self.assertEqual(snapshot['raw']['value'], 10)
            self.assertEqual(snapshot['context'], 'Archives réelles')
            simulated = app.post('actor', '/api/simulate', {'action': 'duplicate', 'index': 0, 'result_id': snapshot['result_id'], 'revision': 0})
            self.assertEqual((simulated['raw']['value'], simulated['estimate']['value']), (11, 10))
            self.assertEqual(len(rows), 10)
            self.assertEqual(len(app.state('actor')['original']), 10)
            self.assertEqual(Audit(d).history('actor')[0]['context'], 'Archives réelles')

    def test_decision_records_the_observed_and_estimated_counts(self):
        with tempfile.TemporaryDirectory() as folder:
            app = App(folder)
            rows = [row for row in DEMO if row['room'] == 'space']
            for decision, actual in [('accept', 4), ('review', 5)]:
                with self.subTest(decision=decision):
                    snapshot = app.post(decision, '/api/load', {'rows': rows, 'context': 'Au-delà du ciel'})
                    simulated = app.post(decision, '/api/simulate', {
                        'action': 'duplicate', 'index': 0, 'revision': 0,
                        'result_id': snapshot['result_id'],
                    })
                    anomaly, = simulated['anomalies']
                    self.assertEqual((anomaly['original_index'], anomaly['index']), (0, 4))
                    result = app.post(decision, '/api/decision', {
                        'id': anomaly['id'], 'revision': simulated['revision'],
                        'result_id': snapshot['result_id'], 'decision': decision,
                        'reason': 'Identifiant et champs comparés',
                    })
                    self.assertEqual(result['raw']['value'], actual)
                    receipt = app.audit.history(decision)[0]
                    self.assertEqual(receipt['counts'], {'before': 5, 'estimated': 4, 'after': actual})
                    self.assertEqual(receipt['reason'], 'Identifiant et champs comparés')
                    self.assertEqual(app.state(decision)['original'], rows)
            self.assertTrue(app.audit.verify())

    def test_tampering(self):
        with tempfile.TemporaryDirectory() as d:
            a = Audit(d)
            a.append('a', {'decision': 'review'})
            self.assertTrue(a.verify())
            with a.connect() as c:
                c.execute('DROP TRIGGER no_update')
                c.execute('UPDATE audit SET payload=?', ('{}',))
            self.assertFalse(a.verify())

class HTTP(unittest.TestCase):

    def test_http(self):
        with tempfile.TemporaryDirectory() as d:
            srv = make_server(0, d)
            t = threading.Thread(target=srv.serve_forever, daemon=True)
            t.start()
            port = srv.server_port
            c = http.client.HTTPConnection('127.0.0.1', port)
            try:
                c.request('GET', '/')
                r = c.getresponse()
                assets = [('/detective/engine.js', 'text/javascript; charset=utf-8')]
                if (MUSEUM / 'index.html').is_file():
                    self.assertEqual(r.status, 200)
                    self.assertIn(b'dd-verify', r.read())
                    assets.extend([
                        ('/js/architecture.js', 'text/javascript; charset=utf-8'),
                        ('/js/detective.js', 'text/javascript; charset=utf-8'),
                        ('/assets/events/higgs.webp', 'image/webp'),
                        ('/assets/sculpture.glb', 'model/gltf-binary'),
                    ])
                else:
                    self.assertEqual(r.status, 302)
                    self.assertEqual(r.getheader('Location'), '/detective/')
                    r.read()
                for path, mime in assets:
                    c.request('GET', path)
                    r = c.getresponse()
                    self.assertEqual(r.status, 200, path)
                    self.assertEqual(r.getheader('Content-Type'), mime)
                    self.assertTrue(r.read(), path)
                c.request('GET', '/assets/events/absent.webp')
                r = c.getresponse()
                self.assertEqual(r.status, 404)
                r.read()
                c.request('GET', '/detective/?embedded=1')
                r = c.getresponse()
                self.assertEqual(r.status, 200)
                self.assertIn(b'Data Detective', r.read())
                c.request('GET', '/private/audit.key')
                r = c.getresponse()
                self.assertEqual(r.status, 404)
                r.read()
                c.request('GET', '/api/state')
                r = c.getresponse()
                cookie = r.getheader('Set-Cookie').split(';')[0]
                data = json.loads(r.read())
                self.assertEqual(data['raw']['value'], 17)
                headers = {'Cookie': cookie, 'Origin': f'http://127.0.0.1:{port}', 'Content-Type': 'application/json'}
                c.request('POST', '/api/simulate', json.dumps({'action': 'duplicate', 'revision': 0, 'index': 3, 'result_id': data['result_id']}), headers)
                r = c.getresponse()
                self.assertEqual(r.status, 200)
                data = json.loads(r.read())
                self.assertEqual(data['delta'], -1)
                c.request('POST', '/api/decision', json.dumps({'decision': 'accept', 'revision': 1, 'result_id': data['result_id'], 'id': data['anomalies'][0]['id'], 'reason': 'preuve'}), headers)
                r = c.getresponse()
                self.assertEqual(r.status, 200)
                self.assertEqual(json.loads(r.read())['raw']['value'], 17)
                c.request('GET', '/api/audit', headers={'Cookie': cookie})
                r = c.getresponse()
                self.assertEqual(len(json.loads(r.read())['events']), 2)
                c.request('GET', '/api/audit')
                r = c.getresponse()
                self.assertEqual(json.loads(r.read())['events'], [])
                c.request('POST', '/api/demo', '{}', {'Content-Type': 'application/json', 'Origin': 'http://evil.example'})
                r = c.getresponse()
                self.assertEqual(r.status, 403)
                r.read()
            finally:
                c.close()
                srv.shutdown()
                srv.server_close()
                t.join()


class StaleSnapshot(unittest.TestCase):
    def test_old_snapshot_cannot_change_new_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            app = App(folder)
            before = app.view('actor', app.state('actor'))
            after = app.post('actor', '/api/demo', {})
            self.assertEqual(before['revision'], after['revision'])
            with self.assertRaises(ValueError):
                app.post('actor', '/api/simulate', {
                    'result_id': before['result_id'], 'revision': before['revision'],
                    'action': 'duplicate', 'index': 3,
                })
            self.assertEqual(app.state('actor')['rows'], DEMO)
