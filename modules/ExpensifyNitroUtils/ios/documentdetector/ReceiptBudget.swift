import Foundation

struct ReceiptBudget {
    static let reserveMs = 300.0

    static let tonesReserveMs = 120.0

    static let textCostMs = 400.0
    static let dewarpCostMs = 350.0
    static let smudgeCostMs = 300.0
    static let fingerCostMs = 80.0
    static let shadingCostMs = 200.0
    static let edgeCleanCostMs = 120.0
    static let imageConversionCostMs = 15.0

    /// Seconds of `ProcessInfo.systemUptime` (monotonic, unlike the wall clock).
    private let deadlineAt: TimeInterval

    init(timeBudgetMs: Double) {
        deadlineAt = ProcessInfo.processInfo.systemUptime + timeBudgetMs / 1000
    }

    func fits(_ costMs: Double) -> Bool {
        ProcessInfo.processInfo.systemUptime + (costMs + Self.reserveMs) / 1000 <= deadlineAt
    }

    func fitsBeforeTones(_ costMs: Double) -> Bool {
        ProcessInfo.processInfo.systemUptime + (costMs + Self.tonesReserveMs) / 1000 <= deadlineAt
    }

    var remainingMs: Int {
        Int((deadlineAt - ProcessInfo.processInfo.systemUptime) * 1000)
    }

    func fitsAfterTones(_ costMs: Double) -> Bool {
        ProcessInfo.processInfo.systemUptime + costMs / 1000 <= deadlineAt
    }
}
