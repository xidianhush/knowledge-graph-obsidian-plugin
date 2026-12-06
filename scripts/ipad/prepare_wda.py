"""Prepare an unsigned preinstalled-WDA IPA, retaining the original app and symbols."""
import argparse
import hashlib
import json
from pathlib import Path
import plistlib
import zipfile


def build_ipa(app, out):
    app, out = Path(app).resolve(), Path(out).resolve()
    if out.exists() or Path(str(out) + '.json').exists():
        raise FileExistsError('Refuse to overwrite prior package or manifest')
    if not app.is_dir() or app.suffix != '.app':
        raise ValueError('Expected an extracted WDA .app directory')
    files, excluded, plists = {}, {}, []
    for file in sorted(app.rglob('*')):
        if file.is_symlink():
            raise ValueError('Unexpected symlink; inspect the official source package')
        if not file.is_file():
            continue
        rel = file.relative_to(app)
        reason = None
        if any(part.lower().endswith('.dsym') for part in rel.parts):
            reason = 'debug-symbols'
        elif any(rel.parts[i] == 'Frameworks' and rel.parts[i + 1].startswith('XC')
                 for i in range(len(rel.parts) - 1)):
            reason = 'device-provided-XCTest-framework'
        if reason:
            excluded[rel.as_posix()] = reason
            continue
        files[rel.as_posix()] = file.read_bytes()
        if rel.name == 'Info.plist' and (len(rel.parts) == 1 or rel.parent.suffix == '.xctest'):
            plists.append(rel.as_posix())
    if 'Info.plist' not in plists:
        raise ValueError('Missing app Info.plist')
    for name in plists:
        info = plistlib.loads(files[name])
        executable = info.get('CFBundleExecutable')
        if not isinstance(executable, str) or Path(executable).name != executable:
            raise ValueError('Invalid bundle executable')
        binary = (Path(name).parent / executable).as_posix()
        if not files.get(binary):
            raise ValueError('Missing bundle runtime executable')
    out.parent.mkdir(parents=True, exist_ok=True)
    prefix = 'Payload/' + app.name + '/'
    with zipfile.ZipFile(out, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            entry = zipfile.ZipInfo.from_file(app / name, prefix + name)
            entry.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(entry, data)
    with zipfile.ZipFile(out) as archive:
        if archive.testzip() is not None:
            raise ValueError('IPA archive integrity failed')
        for name, data in files.items():
            if archive.read(prefix + name) != data:
                raise ValueError('Runtime bytes changed while packaging')
    result = {
        'signed': False,
        'ipaSha256': hashlib.sha256(out.read_bytes()).hexdigest(),
        'files': {name: hashlib.sha256(data).hexdigest() for name, data in files.items()},
        'excluded': excluded,
    }
    Path(str(out) + '.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--app', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    result = build_ipa(args.app, args.out)
    print(json.dumps({'signed': False, 'files': len(result['files']),
                      'excluded': result['excluded'], 'ipaSha256': result['ipaSha256']}))
