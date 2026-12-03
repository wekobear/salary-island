import AppKit
import ApplicationServices
import Foundation

func attribute(_ node: AXUIElement, _ key: String) -> CFTypeRef? {
    var result: CFTypeRef?
    return AXUIElementCopyAttributeValue(node, key as CFString, &result) == .success ? result : nil
}

func hasControl(_ node: AXUIElement, depth: Int = 0) -> Bool {
    guard depth < 16 else { return false }
    let role = attribute(node, kAXRoleAttribute) as? String
    if [kAXTextFieldRole, kAXButtonRole, kAXRadioButtonRole].contains(role ?? ""),
       attribute(node, kAXEnabledAttribute) as? Bool == true,
       attribute(node, kAXSubroleAttribute) == nil { return true }
    return (attribute(node, kAXChildrenAttribute) as? [AXUIElement] ?? []).contains { hasControl($0, depth: depth + 1) }
}

let path = CommandLine.arguments[1]
let identity = Bundle(url: URL(fileURLWithPath: path))!.bundleIdentifier!
guard identity.hasPrefix("local.salaryisland.bench.") else { exit(2) }
for sample in 1...Int(CommandLine.arguments[2])! {
    guard NSRunningApplication.runningApplications(withBundleIdentifier: identity).isEmpty else { exit(3) }
    let start = ProcessInfo.processInfo.systemUptime
    let launch = Process()
    launch.executableURL = URL(fileURLWithPath: "/usr/bin/open")
    launch.arguments = [path]
    try launch.run()
    var windowMS: Int?
    var controlMS: Int?
    var launched: NSRunningApplication?
    while ProcessInfo.processInfo.systemUptime - start < 12 {
        launched = NSRunningApplication.runningApplications(withBundleIdentifier: identity).first
        if let pid = launched?.processIdentifier {
            let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements], 0) as? [[String: Any]] ?? []
            if windows.contains(where: { w in
                guard w[kCGWindowOwnerPID as String] as? Int32 == pid, let box = w[kCGWindowBounds as String] as? [String:Double] else { return false }
                if CommandLine.arguments.contains("--island") {
                    return (600...650).contains(box["Width"] ?? 0) && (425...470).contains(box["Height"] ?? 0) && w[kCGWindowLayer as String] as? Int == 27 && (w[kCGWindowAlpha as String] as? Double ?? 0) > 0
                }
                return box["Width", default: 0] >= 650 && box["Height", default: 0] >= 450
            }) {
                windowMS = windowMS ?? Int((ProcessInfo.processInfo.systemUptime-start)*1000)
                if !CommandLine.arguments.contains("--controls") || !AXIsProcessTrusted() {break}
                let app = AXUIElementCreateApplication(pid)
                if (attribute(app, kAXWindowsAttribute) as? [AXUIElement] ?? []).contains(where: { hasControl($0) }) {
                    controlMS = Int((ProcessInfo.processInfo.systemUptime-start)*1000); break
                }
            }
        }
        Thread.sleep(forTimeInterval: 0.01)
    }
    print("\(sample),\(windowMS ?? -1),\(controlMS ?? -1)")
    guard let app = launched, app.bundleURL?.standardizedFileURL.path == URL(fileURLWithPath: path).standardizedFileURL.path else { exit(4) }
    guard kill(app.processIdentifier, SIGKILL) == 0, windowMS != nil else { exit(5) }
    usleep(250000)
}
