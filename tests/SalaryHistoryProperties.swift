import Foundation

/// Deterministic by default. Pass an unsigned decimal seed to replay another run.
@main
struct SalaryHistoryProperties {
    struct Generator {
        var state: UInt64
        mutating func draw(_ limit: Int) -> Int {
            state = state &* 6364136223846793005 &+ 1442695040888963407
            return Int((state >> 32) % UInt64(limit))
        }
    }

    static func main() throws {
        let seed = UInt64(CommandLine.arguments.dropFirst().first ?? "20261203")!
        var random = Generator(state: seed)
        let zones = ["Asia/Shanghai", "America/New_York", "Pacific/Auckland", "Europe/Berlin"]
        for trial in 0..<256 {
            func expect(_ ok: Bool, _ rule: String) {
                precondition(ok, "\(rule), seed=\(seed), trial=\(trial)")
            }
            let zone = zones[random.draw(zones.count)]
            var schedule = SalarySchedule(timeZoneID: zone)
            schedule.paidBreak = random.draw(2) == 1
            let day = String(format: "2026-%02d-%02d", 1 + random.draw(12), 1 + random.draw(28))
            schedule.exceptions[day] = random.draw(4) != 0
            let noon = SalaryEngine.moment(day, minute: 720, schedule: schedule)
            let pay = Int64(1 + random.draw(10_000_000))
            let original = SalaryProfile(monthlyCents: pay, schedule: schedule)
            let initial = SalaryVersion(effectiveDay: "2025-01-01", profile: original)
            let raised = SalaryProfile(monthlyCents: pay * 2, schedule: schedule)
            let replacement = try SalaryEngine.proposedVersion(for: raised, versions: [initial], now: noon)
            let before = try SalaryEngine.snapshot(at: noon, versions: [initial])
            let after = try SalaryEngine.snapshot(at: noon, versions: [replacement, initial])
            expect(after.dayKey == day && after.monthlyCents == pay * 2, "same-zone save is immediate")
            expect(after.denominatorSeconds == before.denominatorSeconds && after.earnedCents(at: noon) == 2 * before.earnedCents(at: noon), "instant repricing preserves paid intervals")
            expect(after.isWorkday == schedule.exceptions[day], "civil exception overrides weekday")
            let past = SalaryEngine.moment("2025-12-01", minute: 720, schedule: schedule)
            let prior = try SalaryEngine.snapshot(at: past, versions: [initial, replacement])
            expect(prior.versionID == initial.id, "historical day retains original pay version")
            let target = Int64(1 + random.draw(max(1, Int(after.dayCents) + 2)))
            if let crossing = after.crossingDate(cents: target) {
                expect(after.reached(cents: target, at: crossing) && !after.reached(cents: target, at: crossing.addingTimeInterval(-1)), "exact first paid second")
            } else {
                expect(!after.reached(cents: target, at: noon.addingTimeInterval(86400)), "unreachable goal")
            }
            var moved = raised
            moved.schedule.timeZoneID = zones[(zones.firstIndex(of: zone)! + 1 + random.draw(3)) % zones.count]
            let transition = try SalaryEngine.proposedVersion(for: moved, versions: [initial], now: noon)
            let instant = transition.effectiveAt!
            let versions = [transition, initial]
            let left = try SalaryEngine.context(at: instant.addingTimeInterval(-1), versions: versions)
            let right = try SalaryEngine.snapshot(at: instant, versions: versions)
            expect(left.version.id == initial.id && right.versionID == transition.id && left.id != right.id, "zone handoff and ledger identity")
            expect(right.earnedCents(at: instant) == 0, "zone switch cannot retroactively earn")
            let stamp = Double(1 + random.draw(2_000_000_000))
            let base = AIQuotaTimestamp.seconds(stamp)!
            expect(AIQuotaTimestamp.milliseconds(stamp * 1000) == base, "quota epoch units agree")
            let interval = Double(random.draw(86400))
            expect(AIQuotaTimestamp.relative(interval, to: base) == AIQuotaTimestamp.seconds(stamp + interval), "relative quota reset")
            expect(AIQuotaTimestamp.relative(AIQuotaTimestamp.maximumUnixSeconds - stamp + 1, to: base) == nil, "out-of-range reset")
        }
        print("256 generated histories passed, seed \(seed)")
    }
}
