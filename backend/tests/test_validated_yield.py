"""Regression checks against the actual published crop artifacts and HTTP API."""
import sys
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE))
from fastapi.testclient import TestClient
from models.validated_yield import FEATURES, CROPS
import yield_service
# Isolate disease startup persistence from the user's real scan database.
import database.disease_db as db
_temp = tempfile.TemporaryDirectory()
db.DB_PATH = Path(_temp.name) / 'scans.db'
db.IMAGES_DIR = Path(_temp.name) / 'images'
import main


class YieldTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(main.app)
        cls.metrics = yield_service.metrics()

    def sample(self, crop='Rice'):
        return {'crop_type': crop, **{f: sum(limits) / 2 for f, limits in
                                    self.metrics[crop]['bounds'].items()}}

    def test_all_crops_inference_and_recommendations(self):
        for crop in CROPS:
            with self.subTest(crop=crop):
                payload = self.sample(crop)
                response = self.client.post('/predict/both', json=payload)
                self.assertEqual(response.status_code, 200, response.text)
                result = response.json()
                self.assertFalse(result['out_of_distribution'])
                winner = min(['classical', 'quantum'], key=lambda f: self.metrics[crop][f]['cv_rmse'])
                self.assertEqual(result['selected_family'], winner)
                self.assertEqual(result['recommended'], result[winner])
                self.assertEqual(result['recommendations']['predicted_yield_qph'], result[winner]['yield_qph'])
                self.assertEqual(result['recommendations']['pest_interventions'], [])
                self.assertEqual(result['recommendations']['npk_deficiencies'], [])
                for family in ['classical', 'quantum']:
                    point = result[family]
                    self.assertLessEqual(point['confidence_low'], point['yield_qph'])
                    self.assertGreaterEqual(point['confidence_high'], point['yield_qph'])
                    standalone = self.client.post('/predict/' + family, json=payload).json()
                    self.assertEqual(standalone['yield_qph'], point['yield_qph'])
                recs = self.client.post('/recommendations', json=payload)
                self.assertEqual(recs.status_code, 200, recs.text)
                self.assertEqual(recs.json()['predicted_yield_qph'], result['recommended']['yield_qph'])

    def test_out_of_range_no_false_interval_or_alert(self):
        response = self.client.post('/predict/both', json={**self.sample(), 'N': 0}).json()
        self.assertTrue(response['out_of_distribution'])
        self.assertIn('N', response['out_of_range_features'])
        self.assertIsNone(response['recommended']['confidence_low'])
        self.assertEqual(response['recommendations']['severity'], 'unassessed')

    def test_validation_and_no_client_injected_yield(self):
        for update in [{'crop_type': '../../x'}, {'rainfall': 900}, {'N': 'NaN'},
                       {'N': 'Infinity'}, {'predicted_yield_qph': 500}]:
            response = self.client.post('/recommendations', json={**self.sample(), **update})
            self.assertEqual(response.status_code, 422, response.text)
        response = self.client.post('/predict/both', json={**self.sample(), 'crop_type': ' rice '})
        self.assertEqual(response.json()['crop_type'], 'Rice')

    def test_missing_models_error_not_fabrication(self):
        with patch.object(yield_service, 'ROOT', Path(_temp.name)):
            response = self.client.post('/recommendations', json=self.sample())
            self.assertEqual(response.status_code, 503)

    def test_quantum_deterministic_all_features_and_psd(self):
        model = yield_service.load('Rice')['models']['quantum']
        x = np.array([[self.sample()[f] for f in FEATURES]])
        np.testing.assert_allclose(model.predict(x), model.predict(x), atol=1e-12)
        states = model._states(np.repeat(x, 9, axis=0) + np.vstack([np.zeros(8), np.eye(8)]))
        kernel = abs(states @ states.conj().T) ** 2
        np.testing.assert_allclose(np.diag(kernel), 1, atol=1e-12)
        np.testing.assert_allclose(kernel, kernel.T, atol=1e-12)
        self.assertGreater(np.linalg.eigvalsh(kernel).min(), -1e-9)
        for i in range(1, 9):
            self.assertLess(kernel[0, i], 1 - 1e-10)

    def test_split_isolation_and_test_scores_reproducible(self):
        import pandas as pd
        data = pd.read_csv(BASE / 'data/crop_data.csv')
        release = yield_service.ROOT / 'releases' / yield_service.release_id()
        splits = json.loads((release / 'splits.json').read_text())
        heldout = json.loads((release / 'test_predictions.json').read_text())
        for crop in CROPS:
            parts = splits[crop]
            sets = [set(parts[k]) for k in ['train', 'calibration', 'test']]
            self.assertEqual(len(set.union(*sets)), 500)
            for i in range(3):
                for j in range(i):
                    self.assertFalse(sets[i] & sets[j])
            bundle = yield_service.load(crop)
            X = data.loc[parts['test'], FEATURES].to_numpy()
            for family in ['classical', 'quantum']:
                np.testing.assert_allclose(bundle['models'][family].predict(X), heldout[crop][family], atol=1e-8)
                self.assertTrue(np.isfinite(self.metrics[crop][family]['test_r2']))

    def test_calibration_radius_is_independent_and_reproducible(self):
        import pandas as pd
        data = pd.read_csv(BASE / 'data/crop_data.csv')
        release = yield_service.ROOT / 'releases' / yield_service.release_id()
        splits = json.loads((release / 'splits.json').read_text())
        for crop in CROPS:
            rows = data.loc[splits[crop]['calibration']]
            bundle = yield_service.load(crop)
            for family in ['classical', 'quantum']:
                errors = np.sort(abs(rows.yield_qph.to_numpy() - bundle['models'][family].predict(rows[FEATURES].to_numpy())))
                rank = min(len(errors), int(np.ceil((len(errors) + 1) * .9)))
                self.assertAlmostEqual(errors[rank - 1], self.metrics[crop][family]['interval_radius_qph'], places=8)

    def test_duplicate_scan_contract_and_upload_limits(self):
        row = {'id': 12, 'predicted_class': 'Tomato___healthy', 'used_local_model': 1,
               'is_healthy': 1, 'top_3_json': '[]'}
        with patch.object(main, '_DISEASE_MODULE', True), patch.object(main._disease_db, 'check_duplicate', return_value=row):
            response = self.client.post('/disease/scan', files={'file': ('test.jpg', b'cached', 'image/jpeg')})
        self.assertTrue(response.json()['success'])
        self.assertEqual(response.json()['scan_id'], 12)
        for blob, expected in [(b'', 400), (b'x' * (10 * 1024 * 1024 + 1), 413)]:
            response = self.client.post('/disease/scan', files={'file': ('test.jpg', blob, 'image/jpeg')})
            self.assertEqual(response.status_code, expected)
        self.assertEqual(self.client.get('/disease/history?limit=-1').status_code, 422)

    def test_db_duplicate_ids(self):
        payload = dict(image_path='test', image_hash='same', predicted_class='healthy', telugu_name='',
                       english_name='', confidence=99, top_3=[], crop_type='Tomato', is_healthy=True,
                       confidence_tier='high', used_local=True)
        first = main._disease_db.save_scan(**payload)
        self.assertGreater(first, 0)
        self.assertEqual(first, main._disease_db.save_scan(**payload))

    def test_quick_endpoint_requires_complete_valid_inputs(self):
        payload = self.sample()
        response = self.client.post('/yield/predict', json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()['predicted_yield'],
                         self.client.post('/predict/selected', json=payload).json()['recommended']['yield_qph'])
        aliases = dict(zip(['nitrogen', 'phosphorus', 'potassium', 'ph', 'soil_moisture'],
                           [payload.pop(k) for k in ['N', 'P', 'K', 'pH', 'moisture']]))
        self.assertEqual(self.client.post('/yield/predict', json={**payload, **aliases}).status_code, 200)
        for body in [{'crop_type': 'Rice'}, {**self.sample(), 'N': None},
                     {**self.sample(), 'N': -1}, {**self.sample(), 'crop_type': 'unknown'},
                     {**self.sample(), 'predicted_yield': 100}]:
            with self.subTest(body=body):
                self.assertEqual(self.client.post('/yield/predict', json=body).status_code, 422)

    def test_missing_advisory_data_keeps_prediction_available(self):
        with patch.object(main, 'get_solutions', return_value={}):
            response = self.client.post('/predict/both', json=self.sample())
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()['recommendations']['severity'], 'unassessed')

    def test_corrupt_artifacts_return_service_unavailable(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'active_release.json').write_text('[]')
            with patch.object(yield_service, 'ROOT', root):
                self.assertEqual(self.client.get('/metrics').status_code, 503)
        with patch.object(yield_service, '_load', side_effect=EOFError('truncated')):
            self.assertEqual(self.client.post('/predict/both', json=self.sample()).status_code, 503)

    def test_feedback_validation_retries_and_retractions(self):
        scan_id = main._disease_db.save_scan(image_path='test', image_hash='feedback-test',
            predicted_class='Tomato___healthy', telugu_name='', english_name='Healthy Tomato',
            confidence=99, top_3=[], crop_type='Tomato', is_healthy=True,
            confidence_tier='high', used_local=True)
        body = {'scan_id': scan_id, 'feedback': 'wrong', 'corrected_class': 'Healthy Tomato'}
        before = main._disease_db.pending_correction_count()
        for _ in range(2):
            response = self.client.post('/disease/feedback', json=body)
            self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(main._disease_db.pending_correction_count(), before + 1)
        item = next(q for q in main._disease_db.get_active_learning_queue() if q['scan_id'] == scan_id)
        self.assertEqual(item['corrected_class'], 'Tomato___healthy')
        for label in [None, '..\\outside', 'Rice___Leaf_Blast', 'unrecognized disease']:
            self.assertEqual(self.client.post('/disease/feedback', json={**body, 'corrected_class': label}).status_code, 400)
        self.assertEqual(self.client.post('/disease/feedback', json={'scan_id': 999999, 'feedback': 'correct'}).status_code, 404)
        self.assertEqual(self.client.post('/disease/feedback', json={'scan_id': 0}).status_code, 422)
        self.assertEqual(self.client.post('/disease/feedback', json={'scan_id': scan_id, 'feedback': 'correct'}).status_code, 200)
        self.assertEqual(main._disease_db.pending_correction_count(), before)

    def test_review_threshold_never_starts_training(self):
        from disease_engine.active_learning import active_learner
        from unittest.mock import Mock
        database = Mock()
        database.pending_correction_count.return_value = 150
        status = active_learner.get_status(database)
        self.assertEqual(status['pending_corrections'], 150)
        self.assertTrue(status['review_ready'])
        self.assertFalse(status['fine_tune_ready'])
        self.assertFalse(status['automatic_training_enabled'])
        self.assertIn('disabled', active_learner.maybe_trigger_finetune(database))
        database.mark_queue_processed.assert_not_called()

    def test_inference_failure_has_controlled_response(self):
        with self.assertLogs('main', level='ERROR'), \
             patch.object(main._disease_db, 'check_duplicate', return_value=None), \
             patch.object(main.disease_engine, 'predict', side_effect=RuntimeError('broken model')):
            response = self.client.post('/disease/scan', files={'file': ('test.jpg', b'fake', 'image/jpeg')})
        self.assertEqual(response.status_code, 503)
        self.assertIn('temporarily unavailable', response.json()['detail'])

    def test_production_static_paths_and_api_prefix(self):
        self.assertEqual(self.client.get('/api/health').status_code, 200)
        if not hasattr(main, 'serve_spa'):
            self.skipTest('Frontend must be built to exercise production serving')
        self.assertEqual(self.client.get('/').status_code, 200)
        self.assertEqual(self.client.get('/workspace-sw.js').status_code, 200)
        for path in ['/api/missing-endpoint', '/disease/missing-endpoint',
                     '/%2e%2e/README.md', '/..%5cREADME.md']:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 404, (path, response.text[:100]))

    def test_workspace_routes_and_real_disease_runtime(self):
        import io
        from PIL import Image
        # Synthetic image exercises the actual ONNX runtime, not diagnostic accuracy.
        image = io.BytesIO()
        Image.new('RGB', (224, 224), (50, 120, 50)).save(image, format='PNG')
        response = self.client.post('/disease/scan', files={'file': ('runtime.png', image.getvalue(), 'image/png')})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn('success', response.json())
        self.assertTrue(np.isfinite(response.json()['confidence']))
        trace = self.client.post('/quantum/walkthrough', json=self.sample())
        self.assertEqual(trace.status_code, 200, trace.text)
        self.assertAlmostEqual(trace.json()['yield_qph'],
            self.client.post('/predict/quantum', json=self.sample()).json()['yield_qph'], places=2)
        research = self.client.get('/research/evidence')
        self.assertEqual(research.status_code, 200, research.text)
        self.assertEqual(len(research.json()['runs']), 3)
        self.assertTrue(all(r['status'] == 'available' for r in research.json()['runs']))
        self.assertEqual(self.client.post('/workspace/weather', json={'latitude': 100, 'longitude': 80,
            'start': '2020-01-01', 'end': '2020-01-02'}).status_code, 422)


if __name__ == '__main__':
    unittest.main()
