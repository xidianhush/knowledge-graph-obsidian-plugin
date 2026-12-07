import importlib.util
import plistlib
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('prepare_wda', Path(__file__).with_name('prepare_wda.py'))
packer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packer)


class WdaPackaging(unittest.TestCase):
    def test_debug_symbols_excluded_without_changing_runtime_or_test_bundle(self):
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            app = base / 'WebDriverAgentRunner-Runner.app'
            files = {
                'Info.plist': plistlib.dumps({'CFBundleExecutable': 'Runner'}),
                'Runner': b'original runner',
                'PlugIns/Test.xctest/Info.plist': plistlib.dumps({'CFBundleExecutable': 'Test'}),
                'PlugIns/Test.xctest/Test': b'original test',
                'PlugIns/Test.xctest/Frameworks/WebDriverAgentLib.framework/Library': b'original library',
                'PlugIns/Test.xctest.dSYM/Contents/Resources/DWARF/Test': b'debug symbols',
                'PlugIns/Test.xctest.dSYM/Contents/Info.plist': b'debug info',
            }
            for name, data in files.items():
                file = app / name
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_bytes(data)
            out = base / 'fixed.ipa'
            result = packer.build_ipa(app, out)
            self.assertEqual(len(result['excluded']), 2)
            with zipfile.ZipFile(out) as archive:
                self.assertIsNone(archive.testzip())
                self.assertFalse(any('.dSYM/' in name for name in archive.namelist()))
                for name, data in files.items():
                    if '.dSYM/' not in name:
                        self.assertEqual(archive.read('Payload/' + app.name + '/' + name), data)
                        self.assertEqual(archive.getinfo('Payload/' + app.name + '/' + name).external_attr,
                                         zipfile.ZipInfo.from_file(app / name).external_attr)
            self.assertTrue((app / 'PlugIns/Test.xctest.dSYM/Contents/Resources/DWARF/Test').exists())
            with self.assertRaises(FileExistsError):
                packer.build_ipa(app, out)

    def test_missing_runtime_is_rejected_before_creating_output(self):
        with tempfile.TemporaryDirectory() as temp:
            app = Path(temp) / 'Runner.app'
            app.mkdir()
            (app / 'Info.plist').write_bytes(plistlib.dumps({'CFBundleExecutable': 'Missing'}))
            out = Path(temp) / 'broken.ipa'
            with self.assertRaises(ValueError):
                packer.build_ipa(app, out)
            self.assertFalse(out.exists())


if __name__ == '__main__':
    unittest.main()
