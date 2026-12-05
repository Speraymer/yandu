"""Build the per-user Windows installer from pinned official runtime archives."""
import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import subprocess
import urllib.request
import zipfile


def build(cache, output):
    source = Path(__file__).resolve().parent
    cache.mkdir(parents=True, exist_ok=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((source / 'sources.json').read_text(encoding='utf-8'))

    def dependency(name):
        item, path = manifest[name], cache / (name + '.zip')
        valid = False
        if path.exists():
            with path.open('rb') as handle:
                valid = hashlib.file_digest(handle, 'sha256').hexdigest() == item['sha256']
        if not valid:
            if path.exists():
                path.rename(path.with_suffix('.unverified-' + str(path.stat().st_mtime_ns)))
            urllib.request.urlretrieve(item['url'], path)
        with path.open('rb') as handle:
            if hashlib.file_digest(handle, 'sha256').hexdigest() != item['sha256']:
                raise ValueError(name + ' archive hash mismatch')
        return name, path

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        archives = dict(pool.map(dependency, manifest))
    framework = Path(r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319')
    compiler = framework / 'csc.exe'
    references = ['System.Core', 'System.Windows.Forms', 'System.Drawing', 'System.Web.Extensions',
                  'System.IO.Compression', 'System.IO.Compression.FileSystem', 'Microsoft.VisualBasic']
    common = [str(compiler), '/nologo', '/optimize+', '/codepage:65001', '/target:winexe',
              '/win32manifest:' + str(source / 'app.manifest')]
    common += ['/reference:' + str(framework / (name + '.dll')) for name in references]
    app = cache / 'YanduBridge.exe'
    subprocess.run(common + ['/out:' + str(app), str(source / 'BridgeApp.cs')], check=True)
    license_path = cache / 'CODEX-LICENSE.txt'
    urllib.request.urlretrieve('https://raw.githubusercontent.com/openai/codex/rust-v0.174.0/LICENSE', license_path)
    payload = cache / 'payload.zip'
    with zipfile.ZipFile(payload, 'w', zipfile.ZIP_STORED) as archive:
        for name, path in archives.items():
            archive.write(path, name + '.zip')
        for path, name in [(app, 'YanduBridge.exe'), (source.parent / 'bridge.py', 'bridge.py'),
                           (source / 'sources.json', 'sources.json'), (license_path, 'CODEX-LICENSE.txt'),
                           (source.parent.parent / 'LICENSE', 'YANDU-LICENSE.txt'),
                           (source.parent / 'README.md', 'README.md')]:
            archive.write(path, name)
    subprocess.run(common + ['/define:SETUP', '/out:' + str(output),
                             '/resource:' + str(payload) + ',payload.zip', str(source / 'BridgeApp.cs')], check=True)
    with output.open('rb') as handle:
        digest = hashlib.file_digest(handle, 'sha256').hexdigest()
    output.with_suffix('.sha256.txt').write_text(digest + '  ' + output.name + '\n', encoding='utf-8')
    print(json.dumps({'installer': str(output), 'bytes': output.stat().st_size, 'sha256': digest}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    build(args.cache.resolve(), args.out.resolve())
