import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch
from types import SimpleNamespace
from io import BytesIO
from unittest.mock import Mock

spec = importlib.util.spec_from_file_location('bridge', Path(__file__).parents[1] / 'codex-bridge/bridge.py')
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class BridgeTests(unittest.TestCase):
    def test_preflight_has_no_body(self):
        handler = object.__new__(b.Handler)
        handler.headers = {'Origin': 'https://speraymer.github.io'}
        handler.send_response = Mock()
        handler.send_header = Mock()
        handler.end_headers = Mock()
        handler.wfile = BytesIO()
        handler.reply(204, {})
        handler.send_header.assert_any_call('Content-Length', '0')
        self.assertEqual(handler.wfile.getvalue(), b'')

    def test_input_boundaries(self):
        for payload in [{'messages': []}, {'messages': [{'role': 'tool', 'content': 'x'}]},
                        {'messages': [{'role': 'user', 'content': []}]},
                        {'messages': [{'role': 'user', 'content': 'x'}], 'stream': True},
                        {'messages': [{'role': 'user', 'content': 'x'}], 'model': '--shell'}]:
            with self.assertRaises(ValueError):
                b.validate(payload)

    def test_origins_and_dns_rebinding(self):
        handler = object.__new__(b.Handler)
        for host, origin, expected in [('127.0.0.1:18771', 'https://speraymer.github.io', True),
                                       ('evil.test:18771', 'https://speraymer.github.io', False),
                                       ('127.0.0.1:18771', 'https://evil.test', False),
                                       ('127.0.0.1:18771', None, False)]:
            handler.headers = {'Host': host, 'Origin': origin}
            self.assertEqual(handler.permitted(), expected)

    @patch.object(b, 'executable', return_value='codex')
    @patch.object(b.subprocess, 'run')
    def test_subscription_only_and_unicode(self, run, _):
        run.side_effect = [SimpleNamespace(returncode=0, stdout='Logged in using ChatGPT', stderr=''),
                           SimpleNamespace(returncode=0, stdout=json.dumps({'type': 'item.completed',
                            'item': {'type': 'agent_message', 'text': '桥接成功'}}), stderr='')]
        with patch.dict(b.os.environ, {'OPENAI_API_KEY': 'must-not-send'}):
            reply = b.completion({'messages': [{'role': 'user', 'content': '中文'}]}, Path.cwd())
        self.assertEqual(reply['choices'][0]['message']['content'], '桥接成功')
        args, kwargs = run.call_args
        self.assertNotIn('OPENAI_API_KEY', kwargs['env'])
        self.assertIn('--ignore-user-config', args[0])
        self.assertIn('--ephemeral', args[0])

    @patch.object(b, 'executable', return_value='codex')
    @patch.object(b.subprocess, 'run')
    def test_api_key_login_is_rejected(self, run, _):
        run.return_value = SimpleNamespace(returncode=0, stdout='', stderr='Logged in using an API key')
        with self.assertRaisesRegex(ValueError, 'ChatGPT'):
            b.completion({'messages': [{'role': 'user', 'content': 'x'}]}, Path.cwd())
        self.assertEqual(run.call_count, 1)


if __name__ == '__main__':
    unittest.main()
