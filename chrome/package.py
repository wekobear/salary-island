"""Build a deterministic upload with an allowlist, never the checkout or a profile."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
source = root / "extension"
out = root.parent / "work" / "chrome-release"
out.mkdir(parents=True, exist_ok=True)
manifest = json.loads((source / "manifest.json").read_text())
assert manifest["manifest_version"] == 3
assert manifest["version"] == json.loads((root / "package.json").read_text())["version"]
files = [
    "manifest.json", "engine.js", "store.js", "vault.js", "wallet.js", "worker.js",
    "popup.html", "popup.css", "popup.js", "options.html", "options.css", "options.js",
    "preferences.js", "onboarding.js", "options-strings.js", "popup-strings.js",
    *manifest["icons"].values()
]
assert set(files) == {str(p.relative_to(source)) for p in source.rglob("*") if p.is_file() and p.name != ".DS_Store"}
target = out / f"Salary-Island-Chrome-{manifest['version']}.zip"
with ZipFile(target, "w") as archive:
    for name in sorted(files + ["LICENSE.txt"]):
        path = root.parent / "LICENSE" if name == "LICENSE.txt" else source / name
        assert not path.is_symlink() and path.is_file()
        info = ZipInfo(name)
        info.external_attr = 0o100644 << 16
        archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(target) as archive:
    assert archive.testzip() is None
    assert json.loads(archive.read("manifest.json")) == manifest
digest = hashlib.sha256(target.read_bytes()).hexdigest()
(out / "SHA256SUMS").write_text(digest + "  " + target.name + "\n")
print(target.name, target.stat().st_size, digest)
