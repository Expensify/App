import Log from '@libs/Log';
import {isRecord} from '@libs/ObjectUtils';

import type {EventData, PusherEventName} from './types';

/**
 * Pusher hands us event payloads from the server without types, and there is no runtime schema to check them against.
 * This checks that a payload is an object or an array, and returns null for anything else so the event is ignored.
 */
function toEventData<EventName extends PusherEventName>(payload: unknown): EventData<EventName> | null {
    if (!isRecord(payload) && !Array.isArray(payload)) {
        Log.hmmm('[Pusher] Ignoring event data that is not an object', {type: typeof payload});
        return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- server payload with no runtime schema
    return payload as EventData<EventName>;
}

/**
 * Joins the chunks of a chunked event and passes the parsed data to the callback when it is an object or an array.
 * JSON.parse throws on a broken payload, so callers catch and log that.
 */
function callWithChunkedEventData<EventName extends PusherEventName>(chunks: unknown[], eventCallback: (data: EventData<EventName>) => void) {
    const eventData = toEventData<EventName>(JSON.parse(chunks.join('')));
    if (eventData) {
        eventCallback(eventData);
    }
}

export default toEventData;
export {callWithChunkedEventData};
