import UIKit

/// Takes chosen navigation bar items out of their bars once UIKit folds them for a keyboard, and puts them back after.
///
/// In the vertical bar of a foldable iPhone, UIKit folds every item of a bar into its own "more" button once they don't
/// all fit above the keyboard, and keeps their views out of the window then. It decides that in its own handling of the
/// keyboard, before the app gets any keyboard notification, but draws the button only later. Items taken out at the
/// first notification, in the same turn, leave a bar that UIKit lays out again with the ones that are left, before the
/// button shows. A hidden item doesn't do, since UIKit still counts it when it decides whether the items fit.
@MainActor
final class KeyboardFoldedBarItemRemover: NSObject {
    /// Who asked for the item with this `nativeID` to be taken out, told whenever it goes out or comes back.
    private struct Registration {
        let nativeID: String
        let onChange: (Bool) -> Void
    }

    /// An item taken out of a bar, and the items the bar had left without it.
    private struct Removal {
        let nativeID: String
        weak var navigationItem: UINavigationItem?
        let item: UIBarButtonItem
        let index: Int
        let remainingItems: [UIBarButtonItem]
    }

    private var registrations: [UUID: Registration] = [:]
    private var removals: [Removal] = []
    private var isEditingText = false
    private var isKeyboardShown = false
    /// From the moment a field starts editing until no field edits and no keyboard is shown.
    private var areItemsOut = false

    override init() {
        super.init()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(textDidBeginEditing), name: UITextField.textDidBeginEditingNotification, object: nil)
        center.addObserver(self, selector: #selector(textDidBeginEditing), name: UITextView.textDidBeginEditingNotification, object: nil)
        center.addObserver(self, selector: #selector(textDidEndEditing), name: UITextField.textDidEndEditingNotification, object: nil)
        center.addObserver(self, selector: #selector(textDidEndEditing), name: UITextView.textDidEndEditingNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardWillChangeFrame), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardWillShow), name: UIResponder.keyboardWillShowNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardWillHide), name: UIResponder.keyboardWillHideNotification, object: nil)
    }

    func add(nativeID: String, id: UUID, onChange: @escaping (Bool) -> Void) {
        registrations[id] = Registration(nativeID: nativeID, onChange: onChange)
        if areItemsOut {
            removeItems()
            onChange(true)
            return
        }
        // A keyboard that is already open, as when the phone turns with it, sends no notification for these items.
        if isKeyboardShown {
            removeItemsIfFolded()
        }
    }

    func remove(id: UUID) {
        guard let registration = registrations.removeValue(forKey: id) else {
            return
        }
        // Whoever stops this also sets the bar's items itself, so an item that is out stays with what they set.
        removals.removeAll { $0.nativeID == registration.nativeID }
    }

    @objc private func textDidBeginEditing() {
        isEditingText = true
    }

    /// Editing also ends when the focus moves to another field, which starts editing in the same turn, and then the
    /// keyboard stays, so the items stay out with it. With a hardware keyboard no keyboard shows, and the items come back.
    @objc private func textDidEndEditing() {
        isEditingText = false
        restoreItemsIfIdle()
    }

    /// Comes first, also when a shown keyboard grows, as when it adds its row of suggestions.
    @objc private func keyboardWillChangeFrame() {
        removeItemsIfFolded()
    }

    @objc private func keyboardWillShow() {
        isKeyboardShown = true
        removeItemsIfFolded()
    }

    /// A field that something covers, as a menu does, hides its keyboard while it still edits, and gets the keyboard back
    /// once it is shown again without starting to edit again. The items stay out until then.
    @objc private func keyboardWillHide() {
        isKeyboardShown = false
        restoreItemsIfIdle()
    }

    /// Takes the items out if UIKit has folded them: their views are out of the window while their screen is in it.
    private func removeItemsIfFolded() {
        guard !areItemsOut, let root = Self.keyWindow?.rootViewController else {
            return
        }
        let isFolded = Set(registrations.values.map(\.nativeID)).contains { nativeID in
            guard let (viewController, items, index) = Self.findItem(holdingViewWithNativeID: nativeID, from: root) else {
                return false
            }
            return viewController.viewIfLoaded?.window != nil && items[index].customView?.window == nil
        }
        guard isFolded else {
            return
        }
        removeItems()
        areItemsOut = true
        notify(isRemoved: true)
    }

    private func removeItems() {
        guard let root = Self.keyWindow?.rootViewController else {
            return
        }
        for nativeID in Set(registrations.values.map(\.nativeID)) where !removals.contains(where: { $0.nativeID == nativeID }) {
            guard let match = Self.findItem(holdingViewWithNativeID: nativeID, from: root) else {
                continue
            }
            let (viewController, items, index) = match
            let navigationItem = viewController.navigationItem
            var remainingItems = items
            let item = remainingItems.remove(at: index)
            navigationItem.setRightBarButtonItems(remainingItems, animated: false)
            removals.append(Removal(nativeID: nativeID, navigationItem: navigationItem, item: item, index: index, remainingItems: remainingItems))
        }
    }

    private func restoreItemsIfIdle() {
        guard areItemsOut, !isEditingText, !isKeyboardShown else {
            return
        }
        for removal in removals {
            guard let navigationItem = removal.navigationItem else {
                continue
            }
            // React sets the items again when its options change, and then its items are the ones the bar should have.
            let items = navigationItem.rightBarButtonItems ?? []
            guard items.elementsEqual(removal.remainingItems, by: ===) else {
                continue
            }
            var restoredItems = items
            restoredItems.insert(removal.item, at: min(removal.index, restoredItems.count))
            navigationItem.setRightBarButtonItems(restoredItems, animated: false)
        }
        removals.removeAll()
        areItemsOut = false
        // Told only once the keyboard has started to close, so React doesn't give the bar its items back while one is shown.
        notify(isRemoved: false)
    }

    private func notify(isRemoved: Bool) {
        for registration in registrations.values {
            registration.onChange(isRemoved)
        }
    }

    private static var keyWindow: UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first(where: \.isKeyWindow)
    }

    /// The trailing item, among the bars of every screen, whose view holds the React view with this `nativeID`. A covered
    /// screen keeps its bar, and its items count once it is shown again.
    private static func findItem(holdingViewWithNativeID nativeID: String, from viewController: UIViewController) -> (UIViewController, [UIBarButtonItem], Int)? {
        if let items = viewController.navigationItem.rightBarButtonItems, let index = items.firstIndex(where: { $0.customView.map { containsView(withNativeID: nativeID, in: $0) } ?? false }) {
            return (viewController, items, index)
        }
        for child in viewController.children {
            if let match = findItem(holdingViewWithNativeID: nativeID, from: child) {
                return match
            }
        }
        if let presented = viewController.presentedViewController, presented.presentingViewController === viewController {
            return findItem(holdingViewWithNativeID: nativeID, from: presented)
        }
        return nil
    }

    /// React's views keep the `nativeID` prop as `nativeId`, which is read by name, as this module doesn't link React's headers.
    private static func containsView(withNativeID nativeID: String, in view: UIView) -> Bool {
        if view.responds(to: nativeIDSelector), view.value(forKey: "nativeId") as? String == nativeID {
            return true
        }
        return view.subviews.contains { containsView(withNativeID: nativeID, in: $0) }
    }

    private static let nativeIDSelector = NSSelectorFromString("nativeId")
}
