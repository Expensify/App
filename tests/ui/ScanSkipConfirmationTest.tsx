import {act, render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as MoneyRequestActions from '@libs/actions/IOU/MoneyRequest';
import type * as SplitActions from '@libs/actions/IOU/Split';
import getCurrentPosition from '@libs/getCurrentPosition';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import IOURequestStepScan from '@pages/iou/request/step/IOURequestStepScan';
import type {ScanRoute} from '@pages/iou/request/step/IOURequestStepScan/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import {mockShowConfirmModal, resetMockConfirmModal} from '../utils/mockUseConfirmModal';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type CreateTransactionArg = {optimisticTransactionIDs?: string[]; optimisticChatReportID?: string; gpsPoint?: {lat: number; long: number}};

// These mocks isolate the submit-orchestration boundary so we can assert *what ScanSkipConfirmation composes*
// (optimistic-id threading + dismiss-first + cleanup) without exercising the real action/navigation stack.
let triggerFileSelection: ((files: FileObject[]) => void) | null = null;
let capturedCreateTransactionArg: CreateTransactionArg | undefined;
const mockCreateTransaction = jest.fn((arg: CreateTransactionArg) => {
    capturedCreateTransactionArg = arg;
});
const mockCleanupAfterSkipConfirmSubmit = jest.fn();
const mockResolveChatTargetForScan = jest.fn(() => ({report: undefined, chatReportID: 'chat-resolved', optimisticChatReportID: 'optimistic-resolved'}));
// Fire the write synchronously with the fallback override so createTransaction + cleanup run inline.
const mockSubmitWithDismissFirst = jest.fn((params: {executeWrite: (overrides: {shouldHandleNavigation: boolean}) => void}) => params.executeWrite({shouldHandleNavigation: true}));
type StartSplitBill = typeof SplitActions.startSplitBill;
type ResolveOptimisticSplitChatReportID = typeof SplitActions.resolveOptimisticSplitChatReportID;
const mockStartSplitBill = jest.fn<ReturnType<StartSplitBill>, Parameters<StartSplitBill>>();
const mockResolveOptimisticSplitChatReportID = jest.fn<ReturnType<ResolveOptimisticSplitChatReportID>, Parameters<ResolveOptimisticSplitChatReportID>>(() => ({
    optimisticSplitChatReportID: 'optimistic-split-chat',
    chatReportID: 'optimistic-split-chat',
}));
// Read at render time, so the route-type switch has to be a mutable binding rather than a literal in the factory.
let mockScanIouType = 'submit';

let mockLocationPermission = 'granted';

jest.mock('react-native-permissions', () => ({
    RESULTS: {GRANTED: 'granted', DENIED: 'denied', UNAVAILABLE: 'unavailable', BLOCKED: 'blocked', LIMITED: 'limited'},
    PERMISSIONS: {IOS: {CAMERA: 'ios.permission.CAMERA'}, ANDROID: {CAMERA: 'android.permission.CAMERA'}},
    check: jest.fn(async () => mockLocationPermission),
    request: jest.fn(async () => mockLocationPermission),
    checkLocationAccuracy: jest.fn(() => 'full'),
    requestLocationAccuracy: jest.fn(() => 'full'),
    checkMultiple: jest.fn(() => Promise.resolve({})),
    requestMultiple: jest.fn(() => Promise.resolve({})),
    checkNotifications: jest.fn(() => Promise.resolve({status: 'granted', settings: {}})),
    requestNotifications: jest.fn(() => Promise.resolve({status: 'granted', settings: {}})),
    openLimitedPhotoLibraryPicker: jest.fn(),
    openSettings: jest.fn(),
}));

jest.mock('react-native-vision-camera', () => ({
    useCameraDevice: jest.fn(() => null),
    useCameraDevices: jest.fn(() => []),
    usePhotoOutput: jest.fn(() => ({capturePhoto: jest.fn()})),
    useFrameOutput: jest.fn(() => ({})),
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/hooks/useScanRouteParams', () => ({
    __esModule: true,
    default: () => ({iouType: mockScanIouType, routeName: 'Money_Request_Create'}),
}));

jest.mock('@libs/actions/IOU/Split', () => {
    const actual = jest.requireActual<typeof SplitActions>('@libs/actions/IOU/Split');
    return {
        ...actual,
        startSplitBill: (...args: Parameters<StartSplitBill>) => mockStartSplitBill(...args),
        resolveOptimisticSplitChatReportID: (...args: Parameters<ResolveOptimisticSplitChatReportID>) => mockResolveOptimisticSplitChatReportID(...args),
    };
});

jest.mock('@hooks/useFilesValidation', () => {
    const ReactLib = jest.requireActual<typeof React>('react');
    return (callback: (files: FileObject[]) => void) => {
        triggerFileSelection = callback;
        return {
            validateFiles: (files: FileObject[]) => callback(files),
            PDFValidationComponent: ReactLib.createElement(ReactLib.Fragment),
            ErrorModal: ReactLib.createElement(ReactLib.Fragment),
        };
    };
});

jest.mock('@libs/actions/IOU/MoneyRequest', () => {
    const actual = jest.requireActual<typeof MoneyRequestActions>('@libs/actions/IOU/MoneyRequest');
    return {
        ...actual,
        createTransaction: (arg: CreateTransactionArg) => mockCreateTransaction(arg),
        getMoneyRequestParticipantOptions: () => [{accountID: 42, login: 'them@test.com'}],
    };
});

jest.mock('@libs/getCurrentPosition');
jest.mock('@libs/shouldReadLocationDirectly', () => ({__esModule: true, default: (status: string) => status === 'unavailable'}));

jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@hooks/useMultiScanEducationalModal', () => ({__esModule: true, default: () => () => undefined}));

jest.mock('@components/Modal/Global/ModalContext', () => {
    const {createMockModalContextModule} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return createMockModalContextModule();
});

jest.mock('@libs/Navigation/helpers/submitWithDismissFirst', () => ({
    submitWithDismissFirst: (params: {executeWrite: (overrides: {shouldHandleNavigation: boolean}) => void}) => mockSubmitWithDismissFirst(params),
}));

jest.mock('@libs/Navigation/helpers/cleanupAfterSkipConfirmSubmit', () => ({
    __esModule: true,
    default: (shouldHandleNavigation: boolean, params: Record<string, unknown>) => {
        mockCleanupAfterSkipConfirmSubmit(shouldHandleNavigation, params);
    },
}));

jest.mock('@pages/iou/request/step/resolveChatTarget', () => ({
    resolveChatTargetForScan: () => mockResolveChatTargetForScan(),
    resolveChatTargetForSubmitCleanup: jest.fn(),
}));

const REPORT_ID = '1';
const POLICY_ID = 'policy-1';
const TRANSACTION_ID = '101';

function createMinimalReport(): Report {
    return {
        reportID: REPORT_ID,
        policyID: POLICY_ID,
        ownerAccountID: 1,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        isPinned: false,
        lastVisibleActionCreated: '',
        lastReadTime: '',
    };
}

function createUntouchedScanFromReportEntry() {
    const transaction = createRandomTransaction(1);
    transaction.reportID = REPORT_ID;
    transaction.transactionID = TRANSACTION_ID;
    transaction.isFromGlobalCreate = false;
    transaction.amount = 0;
    return transaction;
}

function mockPositionAnswer() {
    jest.mocked(getCurrentPosition).mockImplementation(async (success) => {
        success({
            coords: {
                latitude: 40.7128,
                longitude: -74.006,
                altitude: null,
                accuracy: null,
                altitudeAccuracy: null,
                heading: null,
                speed: null,
            },
            timestamp: 0,
        });
    });
}

async function renderSkipConfirmationScan() {
    const transaction = createUntouchedScanFromReportEntry();
    transaction.receipt = undefined;

    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMinimalReport());
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, name: 'Test', type: CONST.POLICY.TYPE.TEAM});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${TRANSACTION_ID}`, true);
    });
    await waitForBatchedUpdates();

    render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <NavigationContainer>
                    <IOURequestStepScan
                        route={createMock<ScanRoute>({
                            key: 'StepScanSkipLocation',
                            name: SCREENS.MONEY_REQUEST.CREATE,
                            params: {
                                action: CONST.IOU.ACTION.CREATE,
                                iouType: CONST.IOU.TYPE.SUBMIT,
                                reportID: REPORT_ID,
                                transactionID: TRANSACTION_ID,
                            },
                        })}
                        navigation={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['navigation']>({})}
                    />
                </NavigationContainer>
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );

    await waitForBatchedUpdatesWithAct();
    expect(triggerFileSelection).not.toBeNull();
}

async function captureReceipt() {
    const receiptFile = {name: 'receipt.png', type: 'image/png', size: 100, uri: 'file://receipt.png'} as FileObject;

    await act(async () => {
        triggerFileSelection?.([receiptFile]);
    });
    await waitForBatchedUpdates();
}

describe('ScanSkipConfirmation submit orchestration', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        triggerFileSelection = null;
        capturedCreateTransactionArg = undefined;
        mockScanIouType = CONST.IOU.TYPE.SUBMIT;
        mockLocationPermission = 'granted';
        resetMockConfirmModal();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        mockResolveChatTargetForScan.mockReturnValue({report: undefined, chatReportID: 'chat-resolved', optimisticChatReportID: 'optimistic-resolved'});
        mockResolveOptimisticSplitChatReportID.mockReturnValue({optimisticSplitChatReportID: 'optimistic-split-chat', chatReportID: 'optimistic-split-chat'});
        mockSubmitWithDismissFirst.mockImplementation((params) => params.executeWrite({shouldHandleNavigation: true}));
        await Onyx.clear();
    });

    it('threads the UI optimistic ids into createTransaction and runs dismiss-first cleanup on a quick-action scan submit', async () => {
        const transaction = createRandomTransaction(1);
        transaction.reportID = REPORT_ID;
        transaction.transactionID = TRANSACTION_ID;
        transaction.isFromGlobalCreate = false;
        // Non-zero amount keeps the submit off the GPS branch (gpsRequired = amount === 0).
        transaction.amount = 100;
        transaction.receipt = undefined;

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMinimalReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, name: 'Test', type: CONST.POLICY.TYPE.TEAM});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${TRANSACTION_ID}`, true);
        });
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <LocaleContextProvider>
                    <NavigationContainer>
                        <IOURequestStepScan
                            route={createMock<ScanRoute>({
                                key: 'StepScanSkip',
                                name: SCREENS.MONEY_REQUEST.CREATE,
                                params: {
                                    action: CONST.IOU.ACTION.CREATE,
                                    iouType: CONST.IOU.TYPE.SUBMIT,
                                    reportID: REPORT_ID,
                                    transactionID: TRANSACTION_ID,
                                },
                            })}
                            navigation={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['navigation']>({})}
                        />
                    </NavigationContainer>
                </LocaleContextProvider>
            </OnyxListItemProvider>,
        );

        await waitForBatchedUpdatesWithAct();
        expect(triggerFileSelection).not.toBeNull();

        const receiptFile = {name: 'receipt.png', type: 'image/png', size: 100, uri: 'file://receipt.png'} as FileObject;
        await act(async () => {
            triggerFileSelection?.([receiptFile]);
        });
        await waitForBatchedUpdates();

        // The action layer must not navigate; the view layer drives dismiss-first + cleanup itself.
        expect(mockSubmitWithDismissFirst).toHaveBeenCalledTimes(1);
        expect(mockCreateTransaction).toHaveBeenCalledTimes(1);

        // One optimistic id per receipt file, plus the UI-resolved optimistic chat id — so the action writes and the UI navigates to the same target.
        expect(capturedCreateTransactionArg?.optimisticTransactionIDs).toHaveLength(1);
        expect(capturedCreateTransactionArg?.optimisticChatReportID).toBe('optimistic-resolved');

        expect(mockCleanupAfterSkipConfirmSubmit).toHaveBeenCalledTimes(1);
        expect(mockCleanupAfterSkipConfirmSubmit).toHaveBeenCalledWith(true, expect.objectContaining({optimisticChatReportID: 'chat-resolved'}));
    });

    it('attaches the position the scan screen already cached and looks it up only once', async () => {
        // Given a scan that submits without a confirmation screen, on a device that answers a position read
        mockPositionAnswer();

        // When the scan screen opens with location permission already granted
        await renderSkipConfirmationScan();

        // Then the only position read is the snapshot the screen takes before any receipt exists
        expect(getCurrentPosition).toHaveBeenCalledTimes(1);

        // And when the user captures a receipt, which submits it straight away
        await captureReceipt();

        // Then the expense carries the cached position, and the submit read the device no second time
        expect(mockCreateTransaction).toHaveBeenCalledTimes(1);
        expect(capturedCreateTransactionArg?.gpsPoint).toEqual({lat: 40.7128, long: -74.006});
        expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('defers location consent to submit when permission querying fails and attaches the live point instead of cached GPS', async () => {
        // Given a browser whose permission query is unavailable, with an old location cached
        mockLocationPermission = 'unavailable';
        await Onyx.set(ONYXKEYS.USER_LOCATION, {latitude: 1, longitude: 2});
        mockPositionAnswer();

        // When the scan opens, it must not display the explainer or request location
        await renderSkipConfirmationScan();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(getCurrentPosition).not.toHaveBeenCalled();
        await captureReceipt();

        // Then submission uses a direct browser read and attaches only the returned coordinates
        expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), undefined, true);
        expect(mockCreateTransaction).toHaveBeenCalledTimes(1);
        expect(capturedCreateTransactionArg?.gpsPoint).toEqual({lat: 40.7128, long: -74.006});
        expect(mockCleanupAfterSkipConfirmSubmit).toHaveBeenCalledTimes(1);
    });

    it('submits a capture inside the prompt window without coordinates when location permission was never granted', async () => {
        // Given a scan screen whose location prompt is inside the seven day window, on a device that never granted permission
        mockLocationPermission = 'denied';
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, new Date().toISOString());
        });

        // When the user captures a receipt, which submits it straight away
        await renderSkipConfirmationScan();
        await captureReceipt();

        // Then the expense is created without coordinates, and the capture read the device no further, so nothing waited and no permission dialog appeared at the shutter
        expect(mockCreateTransaction).toHaveBeenCalledTimes(1);
        expect(capturedCreateTransactionArg?.gpsPoint).toBeUndefined();
        expect(getCurrentPosition).not.toHaveBeenCalled();
    });

    it('submits a capture on a device that never granted permission, rather than asking again at the shutter', async () => {
        // Given a scan screen on a device that never granted location permission, with no prompt recorded yet, so the
        // scan screen already asked about location when it opened
        mockLocationPermission = 'denied';

        // When the scan screen opens, which asks about location once on its own
        await renderSkipConfirmationScan();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        // And when the user captures a receipt, which submits it straight away
        await captureReceipt();

        // Then the expense goes out without coordinates, and the capture did not restart the prompt, because that
        // prompt belongs to the scan screen and a capture may not be held behind a second one
        expect(mockCreateTransaction).toHaveBeenCalledTimes(1);
        expect(capturedCreateTransactionArg?.gpsPoint).toBeUndefined();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('marks a skip-confirm split as the first of its batch so it creates the chat it navigates to', async () => {
        mockScanIouType = CONST.IOU.TYPE.SPLIT;
        const transaction = createRandomTransaction(1);
        transaction.reportID = REPORT_ID;
        transaction.transactionID = TRANSACTION_ID;
        transaction.isFromGlobalCreate = false;
        transaction.amount = 100;
        transaction.receipt = undefined;

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMinimalReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, name: 'Test', type: CONST.POLICY.TYPE.TEAM});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${TRANSACTION_ID}`, true);
        });
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <LocaleContextProvider>
                    <NavigationContainer>
                        <IOURequestStepScan
                            route={createMock<ScanRoute>({
                                key: 'StepScanSkipSplit',
                                name: SCREENS.MONEY_REQUEST.CREATE,
                                params: {
                                    action: CONST.IOU.ACTION.CREATE,
                                    iouType: CONST.IOU.TYPE.SPLIT,
                                    reportID: REPORT_ID,
                                    transactionID: TRANSACTION_ID,
                                },
                            })}
                            navigation={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['navigation']>({})}
                        />
                    </NavigationContainer>
                </LocaleContextProvider>
            </OnyxListItemProvider>,
        );

        await waitForBatchedUpdatesWithAct();
        expect(triggerFileSelection).not.toBeNull();

        const receiptFile = {name: 'receipt.png', type: 'image/png', size: 100, uri: 'file://receipt.png'} as FileObject;
        await act(async () => {
            triggerFileSelection?.([receiptFile]);
        });
        await waitForBatchedUpdates();

        // Skip confirm splits only the first scanned receipt, so it is always the one that creates the chat.
        expect(mockStartSplitBill).toHaveBeenCalledTimes(1);
        expect(mockStartSplitBill).toHaveBeenCalledWith(expect.objectContaining({isFirstSplitInBatch: true, optimisticSplitChatReportID: 'optimistic-split-chat'}));
        expect(mockCreateTransaction).not.toHaveBeenCalled();
    });
});
