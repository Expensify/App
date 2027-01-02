import type CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {AnyOnyxUpdatesFromServer, ReportUserIsTyping} from '@src/types/onyx';
import type {ConciergeProcessingStatus} from '@src/types/onyx/Response';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {PusherChannel} from '@pusher/pusher-websocket-react-native';
import type PusherClass from 'pusher-js/with-encryption';
import type {Channel, ChannelAuthorizerGenerator} from 'pusher-js/with-encryption';
import type {LiteralUnion, ValueOf} from 'type-fest';

import type TYPE from './EventType';

type SocketEventName = LiteralUnion<'error' | 'connected' | 'disconnected' | 'state_change', string>;

type States = {
    previous: string;
    current: string;
};

type Args = {
    appKey: string;
    cluster: string;
};

type UserIsTypingEvent = ReportUserIsTyping & {
    userLogin?: string;
};

type UserIsLeavingRoomEvent = Record<string, boolean> & {
    userLogin?: string;
};

type AgentZeroProcessingStatusEvent = {
    conciergeProcessingStatus?: ConciergeProcessingStatus;
    updates: Array<{
        onyxMethod: 'merge';
        key: `${typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${string}`;
        value: {
            agentZeroProcessingRequestIndicator: Record<string, string | null>;
        };
    }>;
};

type ConciergeReasoningEvent = {
    reasoning: string;
    agentZeroRequestID: string;
    loopCount: number;
    /**
     * Persona accountID the reasoning should be attributed to — Concierge for Concierge runs,
     * the custom agent's accountID for agent runs. Optional for backward compatibility; absent
     * payloads default to Concierge.
     */
    actorAccountID?: number;
};

type ConciergeDraftEvent = {
    reportID: string;
    reportActionID: string;
    streamSessionID: string;
    sequence: number;
    status: 'started' | 'updated' | 'completed' | 'failed' | 'cleared';
    created: string;
    bodyMarkdown?: string;
    finalRenderedHTML?: string;
    /** HTML of the streamed draft, made the same way as the saved reply's HTML */
    bodyHTML?: string;
    startedAt?: string;
    terminalReason?: string;
    updatedAt?: string;
    /**
     * Persona accountID the streamed draft should be attributed to — Concierge for Concierge
     * runs, the custom agent's accountID for agent runs. Optional for backward compatibility;
     * absent payloads default to Concierge.
     */
    actorAccountID?: number;
};

type ConciergeDraftEventsEvent = {
    events: ConciergeDraftEvent[];
};

type PusherEventMap = {
    [TYPE.USER_IS_TYPING]: UserIsTypingEvent;
    [TYPE.USER_IS_LEAVING_ROOM]: UserIsLeavingRoomEvent;
    [TYPE.AGENT_ZERO_PROCESSING_STATUS]: AgentZeroProcessingStatusEvent;
    [TYPE.CONCIERGE_REASONING]: ConciergeReasoningEvent;
    [TYPE.CONCIERGE_DRAFT_EVENTS]: ConciergeDraftEventsEvent;
    [TYPE.CONCIERGE_DRAFT_STARTED]: ConciergeDraftEvent;
    [TYPE.CONCIERGE_DRAFT_UPDATED]: ConciergeDraftEvent;
    [TYPE.CONCIERGE_DRAFT_COMPLETED]: ConciergeDraftEvent;
    [TYPE.CONCIERGE_DRAFT_FAILED]: ConciergeDraftEvent;
    [TYPE.CONCIERGE_DRAFT_CLEARED]: ConciergeDraftEvent;
};

type EventData<EventName extends string> = {chunk?: string; id?: string; index?: number; final?: boolean} & (EventName extends keyof PusherEventMap
    ? PusherEventMap[EventName]
    : AnyOnyxUpdatesFromServer);

type EventCallbackError = {type?: ValueOf<typeof CONST.ERROR>; data: {code?: number; message?: string}};

type ChunkedDataEvents = {chunks: unknown[]; receivedFinal: boolean};

type SocketEventCallback = (eventName: SocketEventName, data?: States | EventCallbackError) => void;

type PusherWithAuthParams = InstanceType<typeof PusherClass> & {
    config: {
        auth?: {
            params?: unknown;
        };
    };
};

type PusherEventName = LiteralUnion<DeepValueOf<typeof TYPE>, string>;

type PusherSubscriptionErrorData = {type?: string; error?: string; status?: string};

type PusherSubscription = Promise<void> & {
    unsubscribe: () => void;
};

type PusherModule = {
    init: (args: Args) => Promise<void>;
    subscribe: <EventName extends PusherEventName>(channelName: string, eventName?: EventName, eventCallback?: (data: EventData<EventName>) => void) => PusherSubscription;
    unsubscribe: (channelName: string, eventName?: PusherEventName) => void;
    onChannelResubscribe: (channelName: string, callback: () => void) => () => void;
    getChannel: (channelName: string) => Channel | PusherChannel | undefined;
    isSubscribed: (channelName: string) => boolean;
    isAlreadySubscribing: (channelName: string) => boolean;
    sendEvent: <EventName extends PusherEventName>(channelName: string, eventName: EventName, payload: EventData<EventName>) => void;
    disconnect: () => void;
    reconnect: () => void;
    registerSocketEventCallback: (cb: SocketEventCallback) => void;
    claimOutageSync: () => boolean;
    registerCustomAuthorizer?: (authorizer: ChannelAuthorizerGenerator) => void;
    getPusherSocketID: () => string | undefined;
    TYPE: typeof TYPE;
};

export default PusherModule;

export type {
    SocketEventName,
    States,
    Args,
    UserIsTypingEvent,
    UserIsLeavingRoomEvent,
    ConciergeDraftEvent,
    ConciergeDraftEventsEvent,
    EventData,
    EventCallbackError,
    ChunkedDataEvents,
    SocketEventCallback,
    PusherWithAuthParams,
    PusherEventName,
    PusherSubscription,
    PusherSubscriptionErrorData,
};
