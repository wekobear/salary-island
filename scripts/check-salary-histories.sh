#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
swiftc boringNotch/Salary/SalaryCore.swift boringNotch/Salary/SalaryAIQuota.swift tests/SalaryHistoryProperties.swift -o "$scratch/history"
"$scratch/history" "${1:-20261203}"
python3 tests/SalaryPackagingProperties.py
