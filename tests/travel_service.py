"""Exercise the local file service in a temporary directory, without opening a port."""
from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

spec = spec_from_file_location('planner', Path(__file__).resolve().parents[1] / 'Life/travel-planner/server.py')
planner = module_from_spec(spec)
spec.loader.exec_module(planner)


class LocalService(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        planner.DATA_DIR = Path(folder.name)
        planner.DATA_FILE = planner.DATA_DIR / 'trips.json'

    def put(self, data):
        body = json.dumps(data).encode('utf-8')
        request = object.__new__(planner.Handler)
        request.path = '/api/records'
        request.rfile = BytesIO(body)
        request.headers = {'Content-Length': str(len(body))}
        result = []
        request.respond_json = lambda output, status=200: result.append((status, output))
        request.do_PUT()
        return result[0]

    def test_bad_payload_preserves_records(self):
        example = [{'type': 'trip', 'name': 'Weekend'}]
        self.assertEqual(self.put({'trips': example})[0], 200)
        before = planner.DATA_FILE.read_bytes()
        for invalid in [{'records': []}, {'trips': {}}, None, {'trips': [None]}]:
            self.assertEqual(self.put(invalid)[0], 400)
            self.assertEqual(planner.DATA_FILE.read_bytes(), before)
        self.assertEqual(planner.read_payload()['trips'], example)
        self.assertEqual(self.put({'trips': []})[0], 200)
        self.assertEqual(planner.read_payload()['trips'], [])

    def test_static_files_exclude_data(self):
        for path in ['/data/trips.json', '/server.py', '/data/']:
            request = object.__new__(planner.Handler)
            request.path = path
            codes = []
            request.send_error = lambda code, text: codes.append(code)
            self.assertIsNone(request.send_head())
            self.assertEqual(codes, [404])

    def test_variants(self):
        self.assertIn('Tokyo Station', planner.search_query_variants('东京站'))


if __name__ == '__main__':
    unittest.main()
