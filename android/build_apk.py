"""Build a single signed APK from the Android flavor of the local M04 client.

Python 3.10+, JDK 17/21 and Android SDK 35. No Gradle, Maven or network
downloads are needed after the existing web dependencies have been installed.
"""
import argparse
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src/main'
BUILD = ROOT / 'build'
WEB = ROOT.parent / 'web'
PAGE = BUILD / 'page'
SDK = Path(os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT') or '')
JDK = Path(os.environ.get('JAVA_HOME', ''))
TOOLS = SDK / 'build-tools' / '35.0.0'
PLATFORM = SDK / 'platforms/android-35/android.jar'
EXT = '.exe' if os.name == 'nt' else ''
JAVA = JDK / 'bin' / ('java' + EXT)
AAPT = TOOLS / ('aapt2' + EXT)
ALIGN = TOOLS / ('zipalign' + EXT)
SIGNER = TOOLS / 'lib/apksigner.jar'
VERSION = ET.parse(SRC / 'AndroidManifest.xml').getroot().attrib[
    '{http://schemas.android.com/apk/res/android}versionName']


def run(*args, cwd=ROOT, env=None):
    subprocess.run([str(x) for x in args], check=True, cwd=cwd, env=env)


def signing_material():
    # Never copy the signing identity into the repository, build output or APK.
    default = Path(os.environ.get('LOCALAPPDATA') or Path.home() / '.local/share')
    folder = Path(os.environ.get('MHGU_SIGN_DIR') or default / 'MHGU-Outfitter/signing').resolve()
    if folder.is_relative_to(ROOT.parent):
        raise SystemExit('请选择仓库外的独立签名目录')
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    key, password = folder / 'mhgu.p12', folder / 'passphrase'
    if key.exists() != password.exists():
        raise SystemExit('签名文件不完整，请恢复原签名目录。未替换现有密钥。')
    env = os.environ.copy()
    if not key.exists():
        print('Generating a local signing identity outside the source tree.')
        env['MHGU_KEY_PASSWORD'] = secrets.token_urlsafe(36)
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            work = Path(tmp)
            run(JDK / 'bin' / ('keytool' + EXT), '-genkeypair', '-noprompt',
                '-alias', 'mhgu', '-dname', 'CN=MHGU Outfitter, O=MHGU Workshop',
                '-storetype', 'PKCS12', '-keystore', work / key.name, '-keyalg', 'RSA',
                '-keysize', '3072', '-validity', '12000',
                '-storepass:env', 'MHGU_KEY_PASSWORD', env=env)
            with open(work / password.name, 'x', encoding='ascii') as target:
                target.write(env['MHGU_KEY_PASSWORD'])
            for item in (password, key):
                source = work / item.name
                source.chmod(0o600)
                source.rename(item)
    else:
        env['MHGU_KEY_PASSWORD'] = password.read_text('ascii').strip()
    return key, env


def build(reuse_page):
    for required in (AAPT, ALIGN, SIGNER, JAVA, PLATFORM, TOOLS / 'lib/d8.jar'):
        if not required.is_file():
            raise SystemExit('请检查 JAVA_HOME 和 ANDROID_HOME，缺少 ' + str(required))
    BUILD.mkdir(parents=True, exist_ok=True)
    if not reuse_page:
        run('npm.cmd' if os.name == 'nt' else 'npm', 'run', 'android', cwd=WEB)
    if not (PAGE / 'index.html').exists() or not any(
            'mhgu-files-v1' in f.read_text('utf8') for f in PAGE.glob('assets/*.js')):
        raise SystemExit('缺少配装器的 Android 前端，请运行 npm run android')
    output = BUILD / 'outputs'
    output.mkdir(exist_ok=True)
    apk = output / ('MHGU-' + VERSION + '.apk')
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        stage = Path(tmp)
        classes = stage / 'classes'
        classes.mkdir()
        dex = stage / 'dex'
        dex.mkdir()
        generated = stage / 'generated'
        generated.mkdir()
        raw = stage / 'unsigned.apk'
        aligned = stage / 'aligned.apk'
        run(AAPT, 'compile', '--dir', SRC / 'res', '-o', stage / 'res.zip')
        run(AAPT, 'link', '-I', PLATFORM, '--manifest', SRC / 'AndroidManifest.xml',
            '-A', PAGE, '--min-sdk-version', '26', '--target-sdk-version', '35',
            '--java', generated, '-o', raw, stage / 'res.zip')
        run(JDK / 'bin' / ('javac' + EXT), '-encoding', 'UTF-8', '-Xlint:-options', '-source', '8',
            '-target', '8', '-bootclasspath', str(PLATFORM) + os.pathsep +
            str(TOOLS / 'core-lambda-stubs.jar'), '-d', classes, *sorted(SRC.rglob('*.java')),
            *sorted(generated.rglob('R.java')))
        run(JAVA, '-cp', TOOLS / 'lib/d8.jar', 'com.android.tools.r8.D8', '--release',
            '--min-api', '26', '--lib', PLATFORM, '--output', dex,
            *sorted(classes.rglob('*.class')))
        # Repack instead of rewriting only aapt2's central directory. Preserve
        # stored entries (notably resources.arsc) before aligning and signing.
        complete = stage / 'complete.apk'
        with ZipFile(raw) as linked, ZipFile(complete, 'w', compression=ZIP_DEFLATED) as out:
            for item in linked.infolist():
                out.writestr(item.filename, linked.read(item), compress_type=item.compress_type)
            out.write(dex / 'classes.dex', 'classes.dex')
            out.write(ROOT.parent / 'docs/THIRD_PARTY_NOTICES.txt', 'assets/THIRD_PARTY_NOTICES.txt')
        run(ALIGN, '-f', '4', complete, aligned)
        key, env = signing_material()
        signed = stage / 'signed.apk'
        run(JAVA, '-jar', SIGNER, 'sign', '--ks', key, '--ks-key-alias', 'mhgu',
            '--ks-pass', 'env:MHGU_KEY_PASSWORD', '--v4-signing-enabled', 'false',
            '--out', signed, aligned, env=env)
        run(JAVA, '-jar', SIGNER, 'verify', '--verbose', '--print-certs', signed)
        run(ALIGN, '-c', '4', signed)
        with ZipFile(signed) as bundle:
            assert bundle.testzip() is None
            assert bundle.read('assets/index.html') == (PAGE / 'index.html').read_bytes()
            for item in (PAGE / 'assets').iterdir():
                assert bundle.read('assets/assets/' + item.name) == item.read_bytes()
            assert not any(n.endswith(('.p12','.keystore','.jks')) for n in bundle.namelist())
        shutil.copyfile(signed, apk)
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    apk.with_suffix('.apk.sha256').write_text(digest + '  ' + apk.name + '\n',encoding='ascii',newline='\n')
    print(apk.name, apk.stat().st_size, digest)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--reuse-page', action='store_true', help='Reuse an already-built Android frontend')
    build(parser.parse_args().reuse_page)
