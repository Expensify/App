// Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
// Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see LICENSE-expo-app-intents.

import Foundation
import os

/// A request an App Intent queued for NewDot, such as "log an expense", with the values Siri collected.
public struct AppIntentInvocation: Codable, Sendable {
    public let id: String
    public let name: String
    public let params: AppIntentParams

    /// Milliseconds since the epoch, as JavaScript dates use
    public let createdAt: Double

    init(name: String, params: AppIntentParams, now: Date) {
        id = UUID().uuidString
        self.name = name
        self.params = params.mapValues { $0.jsonSafe() }
        createdAt = now.timeIntervalSince1970 * 1000
    }

    public var dictionary: [String: Any] {
        return ["id": id, "name": name, "params": params.mapValues(\.foundationValue), "createdAt": createdAt]
    }
}

extension Notification.Name {
    /// Posted on the main thread after an invocation is queued. NewDot handles the queue only while it runs, so the
    /// app observes this to bring NewDot up when the user is somewhere else, for example in Expensify Classic.
    public static let appIntentInvocationQueued = Notification.Name("ExpensifyAppIntentInvocationQueued")
}

/// Hands the work of an App Intent to NewDot JavaScript. `AppIntent.perform()` calls `dispatch`, which stores the
/// invocation and tells JavaScript about it if it is running. Once JavaScript listens, it asks for whatever was queued
/// before, which comes as events too, and removes each invocation as it handles it.
public actor AppIntentDispatcher {
    public static let shared = AppIntentDispatcher()

    /// Far more than a user can trigger before NewDot runs, which is all the queue exists to hold. Beyond it, the
    /// oldest invocations are dropped.
    static let maxPendingInvocations = 100

    /// An invocation that waited longer is dropped rather than run: the user asked Siri for it right then, and
    /// starting a trip or opening an expense form much later would surprise them. It leaves time to sign in first.
    public static let maxInvocationAge: TimeInterval = 10 * 60

    private static let queueFileName = "queue.json"
    private static let logger = Logger(subsystem: "com.expensify.app-intents", category: "queue")

    private let storage: AppIntentFileStorage
    private let now: @Sendable () -> Date
    private var listeners: [UUID: @Sendable (AppIntentInvocation) -> Void] = [:]

    init(storage: AppIntentFileStorage = .shared, now: @escaping @Sendable () -> Date = Date.init) {
        self.storage = storage
        self.now = now
    }

    /// Never fails: an intent has nowhere to report an error to, so a queue that cannot be read starts over and a
    /// write that fails is logged. The listeners are told either way, so a running NewDot still gets the invocation.
    @discardableResult
    public func dispatch(name: String, params: AppIntentParams = [:]) -> String {
        let invocation = AppIntentInvocation(name: name, params: params, now: now())
        var invocations = unexpired(readQueue())
        invocations.append(invocation)
        if invocations.count > Self.maxPendingInvocations {
            invocations.removeFirst(invocations.count - Self.maxPendingInvocations)
        }
        do {
            try writeQueue(invocations)
        } catch {
            Self.logger.error("Could not save the App Intents queue: \(error.localizedDescription, privacy: .public)")
        }

        for listener in listeners.values {
            listener(invocation)
        }
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: .appIntentInvocationQueued, object: nil)
        }
        return invocation.id
    }

    /// The queued invocations that have not expired, oldest first
    func pendingInvocations() -> [AppIntentInvocation] {
        let invocations = readQueue()
        let current = unexpired(invocations)
        if current.count != invocations.count {
            try? writeQueue(current)
        }
        return current
    }

    func removePendingInvocation(id: String) throws {
        try writeQueue(readQueue().filter { $0.id != id })
    }

    /// Takes the queued invocations called one of `names` out of the queue, oldest first, and tells whether other
    /// invocations are left for NewDot. Expensify Classic runs the requests it has its own screens for, such as scanning
    /// a receipt, so a user who works in Classic stays there. If the queue cannot be saved, nothing is taken: NewDot then
    /// runs every request, which is better than Classic running one that NewDot runs again later.
    public func takePendingInvocations(named names: Set<String>) -> (taken: [AppIntentInvocation], hasOtherInvocations: Bool) {
        let invocations = pendingInvocations()
        let taken = invocations.filter { names.contains($0.name) }
        guard !taken.isEmpty else {
            return ([], !invocations.isEmpty)
        }

        do {
            try writeQueue(invocations.filter { !names.contains($0.name) })
        } catch {
            Self.logger.error("Could not take invocations out of the App Intents queue: \(error.localizedDescription, privacy: .public)")
            return ([], true)
        }
        return (taken, taken.count < invocations.count)
    }

    func clear() {
        storage.remove(Self.queueFileName)
    }

    func addListener(id: UUID, _ listener: @escaping @Sendable (AppIntentInvocation) -> Void) {
        listeners[id] = listener
    }

    func removeListener(id: UUID) {
        listeners.removeValue(forKey: id)
    }

    private func unexpired(_ invocations: [AppIntentInvocation]) -> [AppIntentInvocation] {
        let oldestAllowed = (now().timeIntervalSince1970 - Self.maxInvocationAge) * 1000
        return invocations.filter { $0.createdAt >= oldestAllowed }
    }

    /// A queue that cannot be decoded, for example one written by a different version of this code, is set aside
    /// and the queue starts empty, so one bad file does not block every later invocation.
    private func readQueue() -> [AppIntentInvocation] {
        do {
            guard let data = try storage.read(Self.queueFileName) else {
                return []
            }
            return try JSONDecoder().decode([AppIntentInvocation].self, from: data)
        } catch {
            Self.logger.error("Could not read the App Intents queue, starting it over: \(error.localizedDescription, privacy: .public)")
            storage.setAside(Self.queueFileName)
            return []
        }
    }

    private func writeQueue(_ invocations: [AppIntentInvocation]) throws {
        try storage.write(try JSONEncoder().encode(invocations), to: Self.queueFileName)
    }
}
