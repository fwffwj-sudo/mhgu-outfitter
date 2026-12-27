"""Verify cached text snapshots. No remote JavaScript is executed."""
from pathlib import Path
import hashlib
import json
from urllib.request import urlopen
from urllib.parse import quote

BASE = Path(__file__).resolve().parent
DATA = BASE / 'data'
RAW = DATA / 'raw'
SOURCES = json.loads((DATA/'sources.json').read_text('utf8'))


def normalize(data):
    return data.replace(b'\r\n', b'\n').rstrip(b'\n') + b'\n'


def digest(data):
    return hashlib.sha256(normalize(data)).hexdigest()


def files():
    for src, spec in SOURCES.items():
        for name in spec['files']:
            yield f'{src}/{name}', 'https://raw.githubusercontent.com/{}/{}/{}'.format(
                spec['repo'], spec['ref'], quote(spec['dir'] + name))


def verify(restore=False):
    locked = json.loads((DATA/'sha256.json').read_text('utf8'))
    if set(locked) != {f for f,_ in files()}:
        raise ValueError('来源文件目录与锁定清单不符')
    for name, url in files():
        p = RAW / name
        if restore and not p.exists():
            with urlopen(url, timeout=60) as r:
                data = normalize(r.read())
            if digest(data) != locked[name]:
                raise ValueError(f'下载内容与锁定值不符 {name}')
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
        if not p.is_file() or digest(p.read_bytes()) != locked[name]:
            raise ValueError(f'缺少源文件或内容已变更 {name}')
    return locked


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('--restore', action='store_true', help='从固定版本补齐缺失文件')
    print(len(verify(ap.parse_args().restore)), '份源文件校验通过')
