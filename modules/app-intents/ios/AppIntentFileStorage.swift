import Foundation

/// Reads and writes the file of the App Intents queue. It holds what the user told Siri, such as an amount and a
/// merchant, so it lives in Application Support with file protection, and it is left out of backups because a request
/// expires after a few minutes anyway.
///
/// The protection is "until first unlock", not "complete": iOS can start the app in the background while the device
/// is locked, and the app reads the queue as it starts.
struct AppIntentFileStorage: Sendable {
    let directory: URL

    static let shared = AppIntentFileStorage(
        directory: FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ExpensifyAppIntents", isDirectory: true)
    )

    func read(_ fileName: String) throws -> Data? {
        let url = directory.appendingPathComponent(fileName)
        guard FileManager.default.fileExists(atPath: url.path) else {
            return nil
        }
        return try Data(contentsOf: url)
    }

    func write(_ data: Data, to fileName: String) throws {
        try prepareDirectory()
        try data.write(to: directory.appendingPathComponent(fileName), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    func remove(_ fileName: String) {
        try? FileManager.default.removeItem(at: directory.appendingPathComponent(fileName))
    }

    /// Moves an unreadable file aside rather than deleting it, so a bug report can still recover what was in it
    func setAside(_ fileName: String) {
        let corruptedName = "\(fileName).corrupted"
        remove(corruptedName)
        try? FileManager.default.moveItem(
            at: directory.appendingPathComponent(fileName),
            to: directory.appendingPathComponent(corruptedName)
        )
    }

    private func prepareDirectory() throws {
        guard !FileManager.default.fileExists(atPath: directory.path) else {
            return
        }
        try FileManager.default.createDirectory(
            at: directory,
            withIntermediateDirectories: true,
            attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]
        )
        var directoryURL = directory
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? directoryURL.setResourceValues(values)
    }
}
