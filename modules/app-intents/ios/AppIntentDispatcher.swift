// Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
// Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see LICENSE-expo-app-intents.

import Foundation
import os

public struct AppIntentInvocation: Codable, Sendable {
    public let id: String
    public let name: String
    public let params: AppIntentParams

    /// Milliseconds since the epoch, as JavaScript dates use
    public let createdAt: Double

    init(name: String, params: AppIntentParams) {
        id = UUID().uuidString
        self.name = name
        self.params = params
        createdAt = Date().timeIntervalSince1970 * 1000
    }

    public var dictionary: [String: Any] {
        return ["id": id, "name": name, "params": params.mapValues(\.foundationValue), "createdAt": createdAt]
    }
}

extension Notification.Name {
    /// Lets the app run a request in Expensify Classic while NewDot is not running
    public static let appIntentInvocationQueued = Notification.Name("ExpensifyAppIntentInvocationQueued")
}

/// Queues App Intents until NewDot or Expensify Classic runs them
public actor AppIntentDispatcher {
    public static let shared = AppIntentDispatcher()

    static let maxPendingInvocations = 100

    /// Running an old request would surprise the user, but they need time to sign in first
    static let maxInvocationAge: TimeInterval = 10 * 60

    private static let queueFileName = "queue.json"
    private static let logger = Logger(subsystem: "com.expensify.app-intents", category: "queue")

    private let storage = AppIntentFileStorage.shared
    private var listeners: [UUID: @Sendable (AppIntentInvocation) -> Void] = [:]

    private init() {}

    /// Never throws, because an intent has nowhere to report an error to
    @discardableResult
    public func dispatch(name: String, params: AppIntentParams = [:]) -> String {
        let invocation = AppIntentInvocation(name: name, params: params)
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

    public func hasPendingInvocations() -> Bool {
        return !pendingInvocations().isEmpty
    }

    /// Takes nothing if the queue cannot be saved, so Classic and NewDot never run the same request
    public func takeAllPendingInvocations() -> [AppIntentInvocation] {
        let invocations = pendingInvocations()
        guard !invocations.isEmpty else {
            return []
        }

        do {
            try writeQueue([])
        } catch {
            Self.logger.error("Could not take invocations out of the App Intents queue: \(error.localizedDescription, privacy: .public)")
            return []
        }
        return invocations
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
        let oldestAllowed = (Date().timeIntervalSince1970 - Self.maxInvocationAge) * 1000
        return invocations.filter { $0.createdAt >= oldestAllowed }
    }

    /// Deletes a queue it cannot decode, but keeps one it cannot read, which may just be locked until the first unlock
    private func readQueue() -> [AppIntentInvocation] {
        let data: Data
        do {
            guard let storedData = try storage.read(Self.queueFileName) else {
                return []
            }
            data = storedData
        } catch {
            Self.logger.error("Could not read the App Intents queue: \(error.localizedDescription, privacy: .public)")
            return []
        }

        do {
            return try JSONDecoder().decode([AppIntentInvocation].self, from: data)
        } catch {
            Self.logger.error("Could not decode the App Intents queue, starting it over: \(error.localizedDescription, privacy: .public)")
            storage.remove(Self.queueFileName)
            return []
        }
    }

    private func writeQueue(_ invocations: [AppIntentInvocation]) throws {
        try storage.write(try JSONEncoder().encode(invocations), to: Self.queueFileName)
    }
}
