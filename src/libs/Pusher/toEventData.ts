import type {EventData, PusherEventName} from './types';

/**
 * Pusher hands us event payloads from the server without types, and there is no runtime schema to check them against.
 * This is the one place a payload is trusted as the data of its event.
 */
function toEventData<EventName extends PusherEventName>(payload: unknown): EventData<EventName> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- server payload with no runtime schema, see the comment above
    return payload as EventData<EventName>;
}

export default toEventData;
