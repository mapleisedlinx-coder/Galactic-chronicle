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
