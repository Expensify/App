// Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
// Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see LICENSE-expo-app-intents.

import Foundation

public typealias AppIntentParams = [String: AppIntentValue]

/// A JSON value an App Intent passes to NewDot. Invocations are stored while JavaScript is not running, so their
/// params have to be something that can be written to disk and sent to JavaScript as it is.
public enum AppIntentValue: Codable, Equatable, Sendable, ExpressibleByStringLiteral, ExpressibleByIntegerLiteral,
    ExpressibleByFloatLiteral, ExpressibleByBooleanLiteral, ExpressibleByArrayLiteral, ExpressibleByDictionaryLiteral,
    ExpressibleByNilLiteral
{
    case string(String)
    case int(Int)
    case double(Double)
    case bool(Bool)
    case array([AppIntentValue])
    case object([String: AppIntentValue])
    case null

    /// JSON has no NaN or infinity, and one such number would make the whole invocation impossible to store, so it
    /// becomes null instead.
    func jsonSafe() -> AppIntentValue {
        switch self {
        case .double(let value) where !value.isFinite:
            return .null
        case .array(let values):
            return .array(values.map { $0.jsonSafe() })
        case .object(let values):
            return .object(values.mapValues { $0.jsonSafe() })
        default:
            return self
        }
    }

    var foundationValue: Any {
        switch self {
        case .string(let value):
            return value
        case .int(let value):
            return value
        case .double(let value):
            return value
        case .bool(let value):
            return value
        case .array(let values):
            return values.map(\.foundationValue)
        case .object(let values):
            return values.mapValues(\.foundationValue)
        case .null:
            return NSNull()
        }
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() {
            self = .null
        } else if let value = try? container.decode(Bool.self) {
            self = .bool(value)
        } else if let value = try? container.decode(Int.self) {
            self = .int(value)
        } else if let value = try? container.decode(Double.self) {
            self = .double(value)
        } else if let value = try? container.decode(String.self) {
            self = .string(value)
        } else if let value = try? container.decode([AppIntentValue].self) {
            self = .array(value)
        } else if let value = try? container.decode([String: AppIntentValue].self) {
            self = .object(value)
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Unsupported App Intent value")
        }
    }

    public func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .string(let value):
            try container.encode(value)
        case .int(let value):
            try container.encode(value)
        case .double(let value):
            try container.encode(value)
        case .bool(let value):
            try container.encode(value)
        case .array(let values):
            try container.encode(values)
        case .object(let values):
            try container.encode(values)
        case .null:
            try container.encodeNil()
        }
    }

    public init(stringLiteral value: String) {
        self = .string(value)
    }

    public init(integerLiteral value: Int) {
        self = .int(value)
    }

    public init(floatLiteral value: Double) {
        self = .double(value)
    }

    public init(booleanLiteral value: Bool) {
        self = .bool(value)
    }

    public init(arrayLiteral elements: AppIntentValue...) {
        self = .array(elements)
    }

    public init(dictionaryLiteral elements: (String, AppIntentValue)...) {
        self = .object(Dictionary(uniqueKeysWithValues: elements))
    }

    public init(nilLiteral: ()) {
        self = .null
    }
}
