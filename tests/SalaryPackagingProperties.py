"""Exhaust the registration cleanup outcomes using an in-memory subprocess double."""
from itertools import product
from pathlib import Path
import runpy
from subprocess import CompletedProcess
from unittest.mock import patch

cleanup = runpy.run_path(str(Path(__file__).parents[1] / "scripts/package-salary-release.py"))["unregister_build_output"]
for status, diagnostic, registered, name in product([0, 1, 2], [b"missing -10814", b"other failure"], [True, False], ["With spaces.app", "薪动日常.app"]):
    app = Path("/synthetic/build") / name
    registry = str(app).encode() if registered else b"/Applications/Unrelated.app"
    outputs = [CompletedProcess([], status, b"", diagnostic), CompletedProcess([], 0, registry, b"")]
    with patch("subprocess.run", side_effect=outputs) as run:
        try:
            cleanup(app)
            success = True
        except RuntimeError:
            success = False
        expected = status == 0 or (b"-10814" in diagnostic and not registered)
        assert success == expected
        calls = [call.args[0][1:] for call in run.call_args_list]
        expected_calls = [["-u", "-R", str(app)]]
        if status != 0 and b"-10814" in diagnostic:
            expected_calls.append(["-dump"])
        assert calls == expected_calls
print("24 registration cleanup cases passed")
