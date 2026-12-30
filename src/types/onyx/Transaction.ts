import type {RequestMoneyInformation} from '@libs/actions/IOU/MoneyRequestBuilder';
import type {ReplaceReceiptRetryParams} from '@libs/actions/IOU/Receipt';
import type {StartSplitBilActionParams} from '@libs/actions/IOU/Split';
import type {CreateTrackExpenseParams} from '@libs/actions/IOU/TrackExpense';

import type {IOURequestType, IOUType} from '@src/CONST';
import type CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {FileObject} from '@src/types/utils/Attachment';
import type CollectionDataSet from '@src/types/utils/CollectionDataSet';

import type {KeysOfUnion, ValueOf} from 'type-fest';

import type {Accountant, Attendee, Participant, Split, SplitExpense} from './IOU';
import type * as OnyxCommon from './OnyxCommon';
import type {Unit} from './Policy';
import type RecentWaypoint from './RecentWaypoint';
import type ReportAction from './ReportAction';
import type {ViolationName} from './TransactionViolation';
import type TransactionViolations from './TransactionViolation';

/** Model of waypoint */
type Waypoint = {
    /** The name associated with the address of the waypoint */
    name?: string;

    /** The full address of the waypoint */
    address?: string;

    /** The latitude of the waypoint */
    lat?: number;

    /** The longitude of the waypoint */
    lng?: number;

    /** Address city */
    city?: string;

    /** Address state */
    state?: string;

    /** Address zip code */
    zipCode?: string;

    /** Address country */
    country?: string;

    /** Address street line 1 */
    street?: string;

    /** Address street line 2 */
    street2?: string;

    /** A unique key for waypoint is required for correct draggable list rendering */
    keyForList?: string;
};

/**
 * Collection of waypoints, indexed by `waypoint${index}`
 * where `index` corresponds to the position of the waypoint in the list
 */
type WaypointCollection = Record<string, RecentWaypoint | Waypoint>;

/** Model of transaction comment */
type Comment = {
    attendees?: Attendee[];

    /** Content of the transaction comment */
    comment?: string;

    /** Whether the transaction is on hold */
    hold?: string;

    /** Collection of waypoints associated with the transaction */
    waypoints?: WaypointCollection;

    /** Whether the transaction comment is loading */
    isLoading?: boolean;

    /** Whether the transaction comment is a demo transaction */
    isDemoTransaction?: boolean;

    type?: ValueOf<typeof CONST.TRANSACTION.TYPE>;

    /** Contains information pertaining to time tracking */
    units?: {
        /** Count of the unit */
        count?: number;

        /** Rate of the unit in cents */
        rate?: number;

        /** Unit of the unit (e.g. 'h' for hours) */
        unit?: ValueOf<typeof CONST.TIME_TRACKING.UNIT>;
    };

    /** In custom unit transactions this holds the information of the custom unit */
    customUnit?: TransactionCustomUnit;

    /** Source of the transaction which when specified matches `split` */
    source?: string;

    originalTransactionID?: string;

    /** In split transactions this is a collection of participant split data */
    splits?: Split[];

    splitExpenses?: SplitExpense[];

    /** Total that the user currently owes for splitExpenses */
    splitExpensesTotal?: number;

    splitsStartDate?: string;
    splitsEndDate?: string;

    /** Violations that were dismissed */
    dismissedViolations?: Partial<Record<ViolationName, Record<string, string | number>>>;

    liabilityType?: ValueOf<typeof CONST.TRANSACTION.LIABILITY_TYPE>;

    /** Restriction saved at import: true/false locks reimbursability; null or missing allows changes regardless of later feed settings */
    forceReimbursable?: boolean | null;

    /**
     * Accounting-system vendor matched to this expense.
     * Stored on non-reimbursable card expenses when a vendor is set either by the
     * PHP fuzzy matcher (`wasManuallySet=false`) or by the user / a merchant rule
     * (`wasManuallySet=true`). The flag prevents auto-match from overwriting a
     * deliberate selection.
     */
    vendor?: TransactionCommentVendor;

    /** Timestamp when auto-categorization was initiated (format: "YYYY-MM-DD HH:MM:SS") */
    pendingAutoCategorizationTime?: string;

    /** Odometer start reading for distance expenses */
    odometerStart?: number;

    /** Odometer end reading for distance expenses */
    odometerEnd?: number;

    /** Distance unit the odometer readings were entered in, which can differ from customUnit.distanceUnit after the rate changes */
    odometerUnit?: Unit | null;

    /** Both image fields are needed only locally because server receives only one merged image as receipt */
    /** Odometer start image (File object with uri on web, URI string on native) */
    odometerStartImage?: FileObject | string;

    /** Odometer end image (File object with uri on web, URI string on native) */
    odometerEndImage?: FileObject | string;

    /** Key of the route selected by the user when multiple alternative routes are available (e.g. 'route0', 'route1') */
    selectedRouteKey?: string | null;

    /** Spotnana trip ID, set on travel transactions and used to link the expense to its trip room */
    tripID?: string;
};

/** Model of transaction custom unit */
type TransactionCustomUnit = {
    /** Attributes related to custom unit */
    attributes?: {
        /** Duration of the custom unit for per diem */
        dates: {
            /** Start date of the custom unit */
            start: string;

            /** End date of the custom unit */
            end: string;
        };
    };

    customUnitID?: string;
    customUnitRateID?: string;

    /** Selected per diem workspace, retained locally before its custom units have loaded */
    customUnitPolicyID?: string;

    /** Custom unit amount */
    quantity?: number | null;

    name?: ValueOf<typeof CONST.CUSTOM_UNITS>;

    /** Default rate for custom unit */
    defaultP2PRate?: number | null;

    /** The unit for the distance/quantity */
    distanceUnit?: Unit;

    /** Whether the rate was auto-updated due to a date change (used for tooltip display) */
    rateAutoUpdated?: boolean;

    /**
     * The distance in meters from the route Mapbox or Google Maps chose through the user supplied waypoints.
     * It is used to track when the user has manually increased the distance above the system-calculated route distance.
     */
    routeDistanceMeters?: number | null;

    /** Sub Rates for the custom unit */
    subRates?: Array<{
        /** Key of the sub rate */
        key?: string;

        /** ID of the custom unit sub rate */
        id: string;

        /** Custom unit amount */
        quantity: number;

        /** Custom unit name */
        name: string;

        /** Custom unit rate */
        rate: number;
    }>;

    /** Distance deducted from quantity by the workspace commuter exclusion, in the same unit as quantity */
    commuterExclusion?: number;

    /** Reimbursable distance after commuter exclusion: max(0, quantity - commuterExclusion) */
    reimbursableDistance?: number;

    /** The kind of commute the exclusion represents (not populated yet) */
    commuterExclusionType?: ValueOf<typeof CONST.POLICY.COMMUTER_EXCLUSION_TYPE>;

    /** How the exclusion was configured on the policy */
    commuterExclusionMethod?: ValueOf<typeof CONST.POLICY.COMMUTER_EXCLUSION_METHOD>;
};

/**
 * How much of a trip a workspace that excludes commutes by home and office takes off it. Matching a trip against
 * the member's home and the workspace address needs geocoding, so only the server can decide it.
 */
type CommuterExclusionPreview = {
    /** The workspace the preview was computed for, so one left behind by another workspace is ignored */
    policyID: string;

    /** Whether the trip starts or ends at the member's home, and so has a commute to take off it */
    hasExclusion: boolean;

    /** Whether the trip runs straight between home and the office, which makes all of it the commute */
    isWholeTripExcluded: boolean;

    /** The member's usual one-way commute, to take off a trip that only starts or ends at home */
    commuteDistanceMeters: number;
};

/** Types of geometry */
type GeometryType = 'LineString';

/** A single `[longitude, latitude]` point */
type Coordinate = [number, number];

/** Geometry data */
type Geometry = {
    /** Matrix of points, indexed by their coordinates, GPS trip is represented as a 3 dimensional array to support multiple routes in a single trip */
    coordinates: Coordinate[] | Coordinate[][] | null;

    /** Type of connections between coordinates */
    type?: GeometryType;
};

/** Accepted receipt paths */
type ReceiptSource = string | number;

/** The in-app camera mode a receipt photo was taken in */
type ReceiptCameraMode = ValueOf<typeof CONST.RECEIPT.CAMERA_MODE>;

/** One photo of a receipt taken over several pages */
type ReceiptPage = {
    /** Local path of the photo */
    source: string;

    /** File name the camera gave the photo, used for the viewer title and file type checks */
    filename: string;

    /** MIME type of the photo */
    type: string;
};

/** Model of receipt */
type Receipt = {
    /** Name of receipt file */
    name?: string;

    /** ID of receipt file */
    receiptID?: number;

    /** Path of the receipt file */
    source?: ReceiptSource;

    /** Local file URI preserved on the creating device so the remote source from the server does not cause a reload */
    localSource?: string | null;

    /** When the receipt upload reached the write queue */
    receiptEnqueuedAt?: number;

    /** Name of receipt file */
    filename?: string;

    /** Current receipt scan state */
    state?: ValueOf<typeof CONST.IOU.RECEIPT_STATE>;

    /** Type of the receipt file */
    type?: string;

    reservationList?: Reservation[];

    /** Number of pages in a receipt stored as a PDF. Absent for images, for PDFs uploaded before the backend reported a count, and null while a replacement receipt is pending. */
    pageCount?: number | null;

    isTestReceipt?: true;
    isTestDriveReceipt?: true;

    /** Local thumbnail URI for fast preview on confirmation page */
    thumbnail?: string;

    /** Correlation id created at capture, used to follow this receipt from capture to upload in the logs. */
    receiptTraceId?: string;

    /** Every photo of a draft receipt taken over several pages, in capture order. The first one is also `source`. Null or absent for a one-photo receipt. */
    pages?: ReceiptPage[] | null;

    /** The in-app camera mode a draft receipt was taken in, so more pages are taken the same way. Null when the receipt came from files. */
    cameraMode?: ReceiptCameraMode | null;

    /** Check-in date of a SmartScanned multi-day reservation, in YYYY-MM-DD. Null while a replacement receipt is pending. */
    hotelReservationStartDate?: string | null;

    /** Check-out date of a SmartScanned multi-day reservation, in YYYY-MM-DD. Null while a replacement receipt is pending. */
    hotelReservationEndDate?: string | null;
};

/** Model of route */
type Route = {
    /** Distance amount of the route */
    distance: number | null;

    /** Route geometry data */
    geometry: Geometry;
};

/** Collection of routes, indexed by `route${index}` where `index` is the position of the route in the list */
type Routes = Record<string, Route>;

/** Model of receipt error */
type ReceiptError = {
    /** Path of the receipt file */
    source: string;

    /** Name of the receipt file */
    filename: string;

    /** Action that caused the error */
    action?: string;

    /** Parameters required to retry the failed action */
    retryParams?: StartSplitBilActionParams | CreateTrackExpenseParams | RequestMoneyInformation | ReplaceReceiptRetryParams | string;

    /** Server rejection reason attached when expense creation failed with a specific message */
    message?: string;

    error: typeof CONST.IOU.RECEIPT_ERROR;
};

/** Collection of receipt errors, indexed by a UNIX timestamp of when the error occurred */
type ReceiptErrors = Record<string, ReceiptError>;

/** This represents the details of the traveler */
type TravelerPersonalDetails = {
    /** Email of the traveler */
    email: string;

    /** Name of the traveler */
    name: string;
};

/** Model of reservation */
type Reservation = {
    reservationID?: string;
    start: ReservationTimeDetails;
    end: ReservationTimeDetails;
    type: ReservationType;

    /** In flight reservations, this represents the details of the airline company */
    company?: Company;

    /** In car and hotel reservations, this represents the cancellation policy */
    cancellationPolicy?: string | null;

    /** In car and hotel reservations, this represents the cancellation deadline */
    cancellationDeadline?: string | null;

    /** Collection of passenger confirmations */
    confirmations?: ReservationConfirmation[];

    /** In flight and car reservations, this represents the number of passengers */
    numPassengers?: number;

    /** In flight reservations, this represents the flight duration in seconds */
    duration?: number;

    /** In hotel reservations, this represents the number of rooms reserved */
    numberOfRooms?: number;

    /** In hotel reservations, this represents the room class */
    roomClass?: string;

    /** In flight reservations, this represents the details of the route */
    route?: {
        /** Route airline code */
        airlineCode: string;

        /** Passenger class */
        class?: string;

        /** Passenger seat number */
        number: string;

        /** Rail route name */
        name?: string;
    };

    /** In car reservations, this represents the car dealership name */
    vendor?: string;

    /** In car reservations, this represents the details of the car */
    carInfo?: CarInfo;

    /** Payment type of the reservation */
    paymentType?: string;

    departureGate?: Gate;
    arrivalGate?: Gate;

    /** Coach number for rail */
    coachNumber?: string;

    /** Seat number for rail */
    seatNumber?: string;

    travelerPersonalInfo?: TravelerPersonalDetails;

    /** Type or category of purchased fare */
    fareType?: string;

    legId?: number;
};

/** Model of gate for flight reservation */
type Gate = {
    terminal: string;
    gate: string;
};

/** Model of trip reservation time details */
type ReservationTimeDetails = {
    /** Date timestamp */
    date: string;

    /** In hotel reservations, this is the address of the hotel */
    address?: string;

    /** In car reservations, this is the location of the car dealership */
    location?: string;

    /** In flight reservations, this is the long name of the airport */
    longName?: string;

    /** In flight reservations, this is the short name of the airport */
    shortName?: string;

    timezoneOffset?: string;
    cityName?: string;
};

/** Model of airline company details */
type Company = {
    /** Long name of airline company */
    longName: string;

    /** Short name of airline company */
    shortName?: string;

    /** Phone number of airline company support */
    phone?: string;
};

/** Model of reservation confirmation */
type ReservationConfirmation = {
    /** Passenger name */
    name: string;

    /** Reservation code */
    value: string;
};

/** Model of car details */
type CarInfo = {
    /** Name of the car */
    name?: string;

    engine?: string;
};

/** Types of reservations */
type ReservationType = ValueOf<typeof CONST.RESERVATION_TYPE>;

/** Participant split data */
type SplitShare = {
    /** Amount to be split with participant */
    amount: number;

    /** Whether the split was modified */
    isModified?: boolean;
};

/** Record of participant split data, indexed by their `accountID` */
type SplitShares = Record<number, SplitShare | null>;

/** Accounting-system vendor stored on a transaction's comment NVP */
type TransactionCommentVendor = {
    /** External ID of the vendor in the connected accounting system */
    externalID: string;

    /** Display name of the vendor persisted at match/assign time, so the title still renders a human-readable label after the vendor leaves the synced list */
    name?: string;

    /** Whether the vendor was set manually by a user (vs. auto-matched by the fuzzy matcher) */
    wasManuallySet: boolean;
};

/** Model of transaction */
type Transaction = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The original transaction amount */
        amount: number;

        accountant?: Accountant;

        /** The transaction converted amount in report's currency */
        convertedAmount?: number;

        /** The currency conversion rate from the transaction currency to the report currency */
        currencyConversionRate?: string;

        /** The transaction tax amount */
        taxAmount?: number;

        /** The transaction converted tax amount in report's currency */
        convertedTaxAmount?: number;

        /** The transaction tax code */
        taxCode?: string;

        /** The transaction tax value */
        taxValue?: string | undefined;

        /** The transaction tax name */
        taxName?: string;

        /** Whether the expense is billable */
        billable?: boolean;

        category?: string;

        /** The comment object on the transaction */
        comment?: Comment;

        /** Date that the expense was created */
        created: string;

        /** The original currency of the transaction */
        currency: string;

        /** Any additional error message to show */
        errors?: OnyxCommon.Errors | ReceiptErrors;

        /** Server side errors keyed by microtime */
        errorFields?: OnyxCommon.ErrorFields;

        /** The transaction converted amount in `groupCurrency` currency */
        groupAmount?: number;

        /** The group currency if the transaction is grouped. Defaults to the active policy currency if group has no target currency */
        groupCurrency?: string;

        /** The exchange rate of the transaction if the transaction is grouped. Defaults to the exchange rate against the active policy currency if group has no target currency */
        groupExchangeRate?: number;

        /** The transaction amount converted to its workspace's output currency, stored with the same sign as `amount`. Only sent in search results, and null after an edit changes the amount, currency or report until the next search */
        policyConvertedAmount?: number | null;

        /** The currency of `policyConvertedAmount`, which is the transaction's own currency when it has no workspace. Only sent in search results */
        policyCurrency?: string;

        /** The transaction's request type (e.g. manual, scan, distance). */
        iouRequestType?: IOURequestType;

        /** Draft-only marker set when waypoints come from a reused route, so the client must not refetch the route from the map SDK */
        isReusedRoute?: boolean | null;

        /**
         * Tracks whether the user has explicitly set an amount in the new manual expense flow.
         * A fresh draft transaction starts at amount=0 which is indistinguishable from an intentional $0 entry,
         * so this flag is set to `true` the first time setMoneyRequestAmount is called, allowing the UI
         * to show an empty field initially and the confirmation step to block submission until the field is empty.
         */
        isAmountSet?: boolean;

        /** Prevents recipient defaults from overriding an explicit currency choice, even after the amount is cleared */
        isCurrencySet?: boolean;

        /** Whether the merchant has been explicitly set by the user */
        isMerchantSet?: boolean;

        /** Whether the date has been explicitly picked by the user */
        isCreatedSet?: boolean;

        /** Only on drafts. Set when the user changes a field that has no flag of its own above (category, tag, tax, billable, ...) */
        hasUserEdits?: boolean;

        /** The original merchant name */
        merchant: string;

        /** The edited transaction amount */
        modifiedAmount?: number | string;

        /** The edited attendees list */
        modifiedAttendees?: Attendee[];

        /** The edited transaction date */
        modifiedCreated?: string;

        /** The edited currency of the transaction */
        modifiedCurrency?: string;

        /** The edited merchant name */
        modifiedMerchant?: string;

        /** The edited waypoints for the distance expense */
        modifiedWaypoints?: WaypointCollection;

        /**
         * Used during the creation flow before the transaction is saved to the server and helps dictate where
         * the user is navigated to when pressing the back button on the confirmation step
         */
        participantsAutoAssigned?: boolean;

        participants?: Participant[];

        /** The receipt object associated with the transaction */
        receipt?: Receipt;

        /** The transaction thread reportID - usually set for transactions in the search snapshot */
        transactionThreadReportID?: string | undefined;

        /** The iouReportID associated with the transaction */
        reportID: string | undefined;

        /**
         * The report a failed reject was attempted from.
         */
        rejectFailedFromReportID?: string;

        /** The name of iouReport associated with the transaction */
        reportName?: string;

        routes?: Routes;

        /** Server preview of whether this trip is a commute the workspace excludes, for the confirmation screen */
        commuterExclusionPreview?: CommuterExclusionPreview | null;

        transactionID: string;

        /** Selected transaction IDs for bulk edit operations (only used in draft transactions) */
        selectedTransactionIDs?: string[];

        /**
         * Per-level tag edits captured during a bulk edit, keyed by tag list index.
         * Only used in the bulk-edit draft transaction so apply time can merge each edited level into
         * every selected transaction's own tag instead of overwriting all levels with one shared string.
         */
        bulkEditTagChanges?: Record<string, string>;

        /**
         * The workspace a bulk edit lists categories, tags and taxes from, when the caller already knows it.
         * Expenses that are still being created aren't on a report yet, so the workspace can't be read from their reports.
         */
        bulkEditPolicyID?: string;

        /** Whether the bulk edit goes to every expense matching a Select all search, which the backend edits, instead of the selected expenses */
        areAllMatchingItemsSelected?: boolean;

        /** The kind of report the expenses of a bulk edit will be created on, while they are still being created. Undefined when they won't be on a report. */
        bulkEditReportType?: ValueOf<typeof CONST.REPORT.TYPE>;

        /** The kind of expense the expenses of a bulk edit are being created as, so a split keeps its shares in line with a new amount */
        bulkEditIOUType?: IOUType;

        /** Whether the expenses of a bulk edit may get a negative amount, decided by the confirmation page they are being created on */
        bulkEditIsNegativeAmountAllowed?: boolean;

        /** The transaction tag */
        tag?: string;

        /** Whether the transaction was created globally */
        isFromGlobalCreate?: boolean;

        /**
         * Whether the workspace was set to auto-categorize new expenses when this expense was created.
         * Turning the setting on later does not categorize an expense that already exists.
         */
        wasAutoCategorizeEnabledOnCreation?: boolean;

        /** Whether the transaction was created from the FAB, including Global create button, FloatingCameraButton, QuickAction,... */
        isFromFloatingActionButton?: boolean;

        /** The transaction tax rate */
        taxRate?: string | undefined;

        /** Card Transactions */

        parentTransactionID?: string;

        /** Whether the expense is reimbursable or not */
        reimbursable?: boolean;

        /** The CC for this transaction */
        cardID?: number;

        /** If the transaction is pending or posted */
        status?: ValueOf<typeof CONST.TRANSACTION.STATUS>;

        /** If an EReceipt should be generated for this transaction */
        hasEReceipt?: boolean;

        /** Raw merchant category code for this transaction */
        mcc?: string | number;

        /** The MCC Group for this transaction */
        mccGroup?: ValueOf<typeof CONST.MCC_GROUPS>;

        modifiedMCCGroup?: ValueOf<typeof CONST.MCC_GROUPS>;

        /** If the transaction was made in a foreign currency, we send the original amount and currency */
        originalAmount?: number;

        /** The original currency of the transaction */
        originalCurrency?: string;

        /** Indicates transaction loading */
        isLoading?: boolean;

        /** Holds individual shares of a split keyed by accountID, only used locally */
        splitShares?: SplitShares;

        /** Whether the user input should be kept */
        shouldShowOriginalAmount?: boolean;

        /** The actionable report action ID associated with the transaction */
        actionableWhisperReportActionID?: string;

        linkedTrackedExpenseReportAction?: ReportAction;
        linkedTrackedExpenseReportID?: string;

        /** The bank of the purchaser card, if any */
        bank?: string;

        /** The display name of the purchaser card, if any */
        cardName?: string;

        /** The Expensify Card program the card belongs to (e.g. `TRAVEL_US`), used to derive the travel icon without needing the card in the viewer's own list */
        feedCountry?: string;

        /** The masked PAN of the purchaser card, if any */
        cardNumber?: string;

        /** Whether the transaction is linked to a managed card */
        managedCard?: boolean;

        /** The card transaction's posted date */
        posted?: string;

        /** The withdrawal ID associated with the transaction */
        withdrawalID?: string;

        /** The inserted time of the transaction */
        inserted?: string;

        transactionType?: string;
    },
    keyof Comment | keyof TransactionCustomUnit | 'attendees'
>;

/** Keys of pending transaction fields */
type TransactionPendingFieldsKey = KeysOfUnion<Transaction['pendingFields']>;

/** Additional transaction changes data */
type AdditionalTransactionChanges = {
    comment?: string;
    waypoints?: WaypointCollection;
    attendees?: Attendee[];

    /** The ID of the distance rate */
    customUnitRateID?: string;

    oldAmount?: number;
    oldCurrency?: string;

    /** Previous distance before changes */
    distance?: number;

    /** Odometer start reading for distance expenses */
    odometerStart?: number;

    /** Odometer end reading for distance expenses */
    odometerEnd?: number;

    /** The unit for the distance/quantity */
    quantity?: number;

    /** Key of the route selected by the user when multiple alternative routes are available (e.g. 'route0', 'route1') */
    selectedRouteKey?: string;

    /** Accounting-system vendor on the transaction's comment NVP. `null` clears the vendor. */
    vendor?: TransactionCommentVendor | null;
};

/** Model of transaction changes  */
type TransactionChanges = Partial<Transaction> & AdditionalTransactionChanges;

/** Collection of mock transactions, indexed by `transactions_${transactionID}` */
type TransactionCollectionDataSet = CollectionDataSet<typeof ONYXKEYS.COLLECTION.TRANSACTION>;

/** Transaction that is not associated with any report */
type UnreportedTransaction = Omit<Transaction, 'reportID'> & {
    /** The ID of the report that this transaction is associated with. */
    reportID: '0';
};

/** The transactions of a report and their violations */
type ReportTransactionsAndViolations = {
    /** The report's transactions, keyed by their Onyx key */
    transactions: Record<string, Transaction>;

    /** The non-empty violations of those transactions, keyed by their Onyx key */
    violations: Record<string, TransactionViolations>;
};

/** The transactions and violations of every report, keyed by reportID */
type ReportTransactionsAndViolationsByReportID = Record<string, ReportTransactionsAndViolations>;

export default Transaction;
export type {
    ReportTransactionsAndViolations,
    ReportTransactionsAndViolationsByReportID,
    WaypointCollection,
    Comment,
    Receipt,
    ReceiptCameraMode,
    ReceiptPage,
    Waypoint,
    Routes,
    ReceiptError,
    ReceiptErrors,
    TransactionPendingFieldsKey,
    TransactionChanges,
    Reservation,
    ReservationTimeDetails,
    ReservationType,
    ReceiptSource,
    TransactionCollectionDataSet,
    SplitShares,
    TransactionCustomUnit,
    TransactionCommentVendor,
    UnreportedTransaction,
};
