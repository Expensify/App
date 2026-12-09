// Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
// Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see LICENSE-expo-app-intents.

import Foundation
import os

/// One entry of a catalog NewDot publishes, for example an expense Siri can find or edit.
public struct AppIntentEntityRecord: Codable, Equatable, Sendable {
    public var id: String
    public var title: String
    public var subtitle: String?
    public var metadata: [String: String]

    public init(id: String, title: String, subtitle: String? = nil, metadata: [String: String] = [:]) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.metadata = metadata
    }
}

enum AppIntentCatalogError: LocalizedError {
    case invalidKind(String)
    case invalidEntity(kind: String, field: String)
    case duplicateID(kind: String, id: String)

    var errorDescription: String? {
        switch self {
        case .invalidKind(let kind):
            return "'\(kind)' is not a valid catalog kind. Use letters, digits, '-' or '_'."
        case .invalidEntity(let kind, let field):
            return "An entity of the '\(kind)' catalog has an empty \(field)."
        case .duplicateID(let kind, let id):
            return "More than one entity of the '\(kind)' catalog has the id '\(id)'."
        }
    }
}

/// The catalogs NewDot publishes for the App Intents, which read them without starting JavaScript: "find my Uber
/// expenses" is answered from what NewDot stored the last time it ran. Each kind is its own file.
public actor AppIntentEntityStore {
    public static let shared = AppIntentEntityStore()

    private static let fileNamePrefix = "catalog-"
    private static let logger = Logger(subsystem: "com.expensify.app-intents", category: "catalog")

    private let storage: AppIntentFileStorage

    init(storage: AppIntentFileStorage = .shared) {
        self.storage = storage
    }

    /// An unreadable catalog reads as empty rather than throwing: NewDot replaces it the next time it publishes, and
    /// until then the intents answer as if there were nothing to find.
    public func entities(ofKind kind: String) throws -> [AppIntentEntityRecord] {
        guard Self.isValidKind(kind) else {
            throw AppIntentCatalogError.invalidKind(kind)
        }
        do {
            guard let data = try storage.read(Self.fileName(kind: kind)) else {
                return []
            }
            return try JSONDecoder().decode([AppIntentEntityRecord].self, from: data)
        } catch {
            Self.logger.error("Could not read the '\(kind, privacy: .public)' catalog: \(error.localizedDescription, privacy: .public)")
            return []
        }
    }

    /// Replaces the catalog of a kind, leaving the previous one in place when the new one is invalid. NewDot publishes
    /// on every change of the data it is built from, so a catalog that did not change is not written again.
    func setCatalog(kind: String, entities: [AppIntentEntityRecord]) throws {
        guard Self.isValidKind(kind) else {
            throw AppIntentCatalogError.invalidKind(kind)
        }

        // An entity without an id can never be matched, and one without a title has nothing for Siri to say
        var seenIDs = Set<String>()
        for entity in entities {
            if Self.isBlank(entity.id) {
                throw AppIntentCatalogError.invalidEntity(kind: kind, field: "id")
            }
            if Self.isBlank(entity.title) {
                throw AppIntentCatalogError.invalidEntity(kind: kind, field: "title")
            }
            if !seenIDs.insert(entity.id).inserted {
                throw AppIntentCatalogError.duplicateID(kind: kind, id: entity.id)
            }
        }

        // Sorted keys, because `metadata` is a dictionary and equal catalogs would otherwise encode differently
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        let data = try encoder.encode(entities)
        let fileName = Self.fileName(kind: kind)
        guard data != (try? storage.read(fileName)) else {
            return
        }
        try storage.write(data, to: fileName)
    }

    func clear() {
        for fileName in storage.fileNames() where fileName.hasPrefix(Self.fileNamePrefix) {
            storage.remove(fileName)
        }
    }

    /// The kind becomes part of a file name, so it is limited to characters that cannot leave the directory
    private static func isValidKind(_ kind: String) -> Bool {
        return !kind.isEmpty && kind.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }
    }

    private static func isBlank(_ value: String) -> Bool {
        return value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private static func fileName(kind: String) -> String {
        return "\(fileNamePrefix)\(kind).json"
    }
}
