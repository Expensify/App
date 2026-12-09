import Foundation

/// Lets the Objective-C++ TurboModule reach the queue and the catalog store. Both are actors, which Objective-C
/// cannot call, so every call here starts a task and reports back through a completion handler.
@objc(EXPAppIntentsBridge)
public final class AppIntentsBridge: NSObject {
    /// Starts sending each new invocation to `listener` until the returned subscription is invalidated. Each
    /// TurboModule instance holds its own subscription: NewDot is torn down whenever the user goes back to Expensify
    /// Classic, and the module of a torn-down instance must stop receiving invocations.
    @objc public static func subscribe(_ listener: @escaping @Sendable ([String: Any]) -> Void) -> AppIntentsSubscription {
        let subscription = AppIntentsSubscription()
        let id = subscription.id
        Task {
            // The listener is added from a task, so an invalidation can reach the dispatcher first. The flag keeps a
            // listener added after it from ever sending anything.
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

    /// Reports a failure as a message, since the module only passes it on to JavaScript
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

    /// Forgets everything the signed-out account left behind: its queued requests and the expenses in its catalogs
    @objc public static func clearAll() {
        Task {
            await AppIntentDispatcher.shared.clear()
            await AppIntentEntityStore.shared.clear()
        }
    }

    /// Reports a failure as a message, since the module only passes it on to JavaScript. `entities` is untyped because
    /// it comes from JavaScript as it is, and an element that is not a dictionary would crash a typed bridge.
    @objc public static func setEntityCatalog(
        kind: String,
        entities: [Any],
        completion: @escaping @Sendable (String?) -> Void
    ) {
        let records = entities.compactMap { ($0 as? [String: Any]).flatMap(record(from:)) }
        guard records.count == entities.count else {
            completion("An entity of the '\(kind)' catalog has no id or title")
            return
        }
        Task {
            do {
                try await AppIntentEntityStore.shared.setCatalog(kind: kind, entities: records)
                completion(nil)
            } catch {
                completion(error.localizedDescription)
            }
        }
    }

    private static func record(from entity: [String: Any]) -> AppIntentEntityRecord? {
        guard let id = entity["id"] as? String, let title = entity["title"] as? String else {
            return nil
        }
        return AppIntentEntityRecord(
            id: id,
            title: title,
            subtitle: entity["subtitle"] as? String,
            metadata: entity["metadata"] as? [String: String] ?? [:]
        )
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
