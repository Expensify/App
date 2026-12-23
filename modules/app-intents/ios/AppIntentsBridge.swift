import Foundation

/// Lets the TurboModule reach the queue, an actor that Objective-C cannot call
@objc(EXPAppIntentsBridge)
public final class AppIntentsBridge: NSObject {
    /// Each TurboModule instance has its own subscription, so a torn-down NewDot stops receiving invocations
    @objc public static func subscribe(_ listener: @escaping @Sendable ([String: Any]) -> Void) -> AppIntentsSubscription {
        let subscription = AppIntentsSubscription()
        let id = subscription.id
        Task { [subscription] in
            // The subscription can be invalidated before this task adds the listener
            await AppIntentDispatcher.shared.addListener(id: id) { [weak subscription] invocation in
                guard let subscription, subscription.isValid else {
                    return
                }
                listener(invocation.dictionary)
            }
        }
        return subscription
    }

    @objc public static func pendingInvocations(_ completion: @escaping @Sendable ([[String: Any]]) -> Void) {
        Task {
            completion(await AppIntentDispatcher.shared.pendingInvocations().map(\.dictionary))
        }
    }

    @objc public static func removePendingInvocation(_ invocationID: String, completion: @escaping @Sendable (String?) -> Void) {
        Task {
            do {
                try await AppIntentDispatcher.shared.removePendingInvocation(id: invocationID)
                completion(nil)
            } catch {
                completion(error.localizedDescription)
            }
        }
    }

    @objc public static func clearAll() {
        Task {
            await AppIntentDispatcher.shared.clear()
        }
    }
}

@objc(EXPAppIntentsSubscription)
public final class AppIntentsSubscription: NSObject, @unchecked Sendable {
    let id = UUID()
    private let lock = NSLock()
    private var isInvalidated = false

    var isValid: Bool {
        lock.lock()
        defer { lock.unlock() }
        return !isInvalidated
    }

    @objc public func invalidate() {
        lock.lock()
        isInvalidated = true
        lock.unlock()

        let id = id
        Task {
            await AppIntentDispatcher.shared.removeListener(id: id)
        }
    }
}
