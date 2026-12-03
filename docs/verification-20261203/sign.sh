set -eu
phase=$1
src=$2
app="$PWD/work/verification/$phase.app"
case "$phase" in before|after|gui) ;; *) exit 2 ;; esac
if [[ -e "$app" ]]; then
  echo "Output already exists: $app" >&2
  exit 2
fi
cp -cR "$src" "$app"
plutil -replace CFBundleIdentifier -string "local.salaryisland.bench.dec03.$phase" "$app/Contents/Info.plist"
for fw in "$app"/Contents/Frameworks/*.framework; do codesign --force --deep --sign - "$fw"; done
codesign --force --sign - --entitlements BoringNotchXPCHelper/BoringNotchXPCHelper.entitlements "$app/Contents/XPCServices/BoringNotchXPCHelper.xpc"
codesign --force --sign - --entitlements boringNotch/boringNotch.entitlements "$app"
codesign --verify --deep --strict "$app"
