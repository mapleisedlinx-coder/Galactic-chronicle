"""Verify each packaged web file is byte-for-byte identical in the APK payload."""
import hashlib
import sys
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as web, ZipFile(sys.argv[2]) as apk:
    names = {entry.filename for entry in apk.infolist() if not entry.is_dir()}
    expected = [entry for entry in web.infolist() if not entry.is_dir()]
    assert expected and any(entry.filename == 'index.html' for entry in expected)
    for entry in expected:
        target = 'assets/public/' + entry.filename
        if target not in names:
            raise SystemExit('APK missing web file: ' + entry.filename)
        with web.open(entry) as source, apk.open(target) as staged:
            if hashlib.file_digest(source, 'sha256').digest() != hashlib.file_digest(staged, 'sha256').digest():
                raise SystemExit('APK web file differs from verified bundle: ' + entry.filename)
    print(f'APK web content verified: {len(expected)} identical files.')

    # The compiled APK must also contain both native adaptive launcher layers.
    # Android may recompress PNGs, so validate packaged resources by their PNG dimensions.
    import struct
    for layer in ('background','foreground'):
        matches = [n for n in names if n.startswith('res/') and n.endswith('/galactic_launcher_' + layer + '.png')]
        if len(matches) != 1:
            raise SystemExit('APK missing unique native launcher ' + layer + ': ' + str(matches))
        with apk.open(matches[0]) as f:
            header = f.read(24)
        if header[:8] != b'\x89PNG\r\n\x1a\n' or struct.unpack('>II', header[16:24]) != (512,512):
            raise SystemExit('APK launcher asset has invalid PNG dimensions: ' + matches[0])
    print('APK native adaptive launcher layers verified.')
