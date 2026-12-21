import Log from '@libs/Log';

import type {JsonValue} from '@ua/react-native-airship';

import pako from 'pako';

import type {AnyPushNotificationData} from './NotificationType';

const GZIP_MAGIC_NUMBER = '\x1f\x8b';

/** The payload is JSON built by our API (see the link in NotificationType.ts), so every parsed form is read as notification data here, in one place. */
function toPushNotificationData(payload: unknown): AnyPushNotificationData {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the payload is JSON from our API and is passed on as sent, partial payloads and raw Onyx updates included; checking it field by field would need a decoder
    return payload as AnyPushNotificationData;
}

/**
 * Parse the payload of a push notification. On Android, some notification payloads are sent as a JSON string rather than an object
 */
export default function parsePushNotificationPayload(payload: JsonValue | undefined): AnyPushNotificationData | undefined {
    if (payload === undefined) {
        return undefined;
    }

    // No need to parse if it's already an object
    if (typeof payload !== 'string') {
        return toPushNotificationData(payload);
    }

    // Gzipped JSON String
    try {
        const binaryStringPayload = atob(payload);
        if (!binaryStringPayload.startsWith(GZIP_MAGIC_NUMBER)) {
            throw Error();
        }
        const compressed = Uint8Array.from(binaryStringPayload, (x) => x.charCodeAt(0));
        const decompressed = pako.inflate(compressed, {to: 'string'});
        const parsedPayload: unknown = JSON.parse(decompressed);
        return toPushNotificationData(parsedPayload);
    } catch {
        Log.hmmm('[PushNotification] Failed to parse the payload as a Gzipped JSON string', payload);
    }

    // JSON String
    try {
        const parsedPayload: unknown = JSON.parse(payload);
        return toPushNotificationData(parsedPayload);
    } catch {
        Log.hmmm(`[PushNotification] Failed to parse the payload as a JSON string`, payload);
    }

    return undefined;
}
