import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type AttachmentPickerProps from '@components/AttachmentPicker/types';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestReceiptView from '@components/ReportActionItem/MoneyRequestReceiptView';

import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

type OpenPicker = Parameters<AttachmentPickerProps['children']>[0]['openPicker'];

const mockOpenPicker = jest.fn<ReturnType<OpenPicker>, Parameters<OpenPicker>>();

// The component renders outside a NavigationContainer here, so the screen-bound hook cannot read focus.
jest.mock('@hooks/useScreenBoundDynamicRoute', () => () => (suffix: string) => suffix);

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        useRoute: () => ({key: 'test', name: 'test', params: {}}),
    };
});

jest.mock('@components/AttachmentPicker', () => {
    function MockAttachmentPicker({children}: AttachmentPickerProps) {
        return <>{children({openPicker: mockOpenPicker})}</>;
    }
    return MockAttachmentPicker;
});

jest.mock('@hooks/useFilesValidation', () => (onFilesValidated: (files: FileObject[]) => void) => ({
    validateFiles: onFilesValidated,
    PDFValidationComponent: null,
}));

jest.mock(
    '@components/ReceiptAlternativeMethods',
    () =>
        function MockReceiptAlternativeMethods() {
            return null;
        },
);

// The real PDF overlay reports its own load completion on its own timing, independent of the generic image load
// (onLoad) and of re-renders. Tests drive that timing explicitly via reportPDFLoadSuccess/reportPDFLoadFailure,
// instead of this mock inferring "loaded" from a prop changing, which can't represent a load still in flight.
const mockReceiptImage: {shouldCompleteLoad: boolean; lastPDFPage?: number; reportPDFLoadSuccess?: () => void; reportPDFLoadFailure?: () => void} = {
    shouldCompleteLoad: true,
};

jest.mock('@components/ReportActionItem/ReportActionItemImage', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    function MockReportActionItemImage({
        onLoad,
        onPDFLoadSuccess,
        onPDFLoadFailure,
        pdfPage,
    }: {
        onLoad?: () => void;
        onPDFLoadSuccess?: () => void;
        onPDFLoadFailure?: () => void;
        pdfPage?: number;
    }) {
        useEffect(() => {
            mockReceiptImage.lastPDFPage = pdfPage;
            if (pdfPage === undefined) {
                mockReceiptImage.reportPDFLoadSuccess = undefined;
                mockReceiptImage.reportPDFLoadFailure = undefined;
                return;
            }
            mockReceiptImage.reportPDFLoadSuccess = onPDFLoadSuccess;
            mockReceiptImage.reportPDFLoadFailure = onPDFLoadFailure;
        }, [pdfPage, onPDFLoadSuccess, onPDFLoadFailure]);
        useEffect(() => {
            if (!mockReceiptImage.shouldCompleteLoad) {
                return;
            }
            onLoad?.();
        }, [onLoad]);
        return null;
    }
    return MockReportActionItemImage;
});

const mockDeviceCapabilities = {hasHoverSupport: false};

jest.mock('@libs/DeviceCapabilities', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/DeviceCapabilities');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        hasHoverSupport: () => mockDeviceCapabilities.hasHoverSupport,
    };
});

jest.mock('@src/languages/IntlStore', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const en: Record<string, unknown> = require('@src/languages/en').default;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const flatten: (obj: Record<string, unknown>) => Record<string, unknown> = require('@src/languages/flattenObject').default;
    const cache = new Map<string, Record<string, unknown>>();
    cache.set('en', flatten(en));
    return {
        getCurrentLocale: jest.fn(() => 'en'),
        getDateFnsLocale: jest.fn(() => undefined),
        load: jest.fn(() => Promise.resolve()),
        get: jest.fn((key: string, locale?: string) => {
            const translations = cache.get(locale ?? 'en');
            return translations?.[key] ?? null;
        }),
    };
});

jest.mock('@assets/emojis', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@assets/emojis');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        default: actual.default,
        importEmojiLocale: jest.fn(() => Promise.resolve()),
    };
});

jest.mock('@libs/EmojiTrie', () => ({
    buildEmojisTrie: jest.fn(),
}));

// Override IDs so we control Onyx keys and can use evictableKeys for REPORT_ACTIONS
const TEST_PARENT_REPORT_ID = 'testParentReportID';
const TEST_CHAT_REPORT_ID = 'testChatReportID';
const TEST_OWNER_ACCOUNT_ID = 1;
const TEST_OTHER_ACCOUNT_ID = 2;
const TEST_REPORT_ID = 'testReportID';
const TEST_ACTION_ID = 'testActionID';
const TEST_TRANSACTION_ID = 'testTransactionID';
const TEST_POLICY_ID = 'testPolicyID';

const testReport: Report = {
    reportID: TEST_REPORT_ID,
    parentReportID: TEST_PARENT_REPORT_ID,
    parentReportActionID: TEST_ACTION_ID,
    policyID: TEST_POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    participants: {},
    reportName: '',
    lastReadTime: '',
    lastVisibleActionCreated: '',
    lastMessageText: '',
    lastActorAccountID: 1,
    ownerAccountID: 1,
    managerID: 1,
    total: 0,
    unheldTotal: 0,
    permissions: [CONST.REPORT.PERMISSIONS.READ, CONST.REPORT.PERMISSIONS.WRITE],
    writeCapability: CONST.REPORT.WRITE_CAPABILITIES.ALL,
    lastActionType: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    stateNum: 0,
    statusNum: 0,
    hasOutstandingChildRequest: false,
    hasOutstandingChildTask: false,
    isPinned: false,
    isWaitingOnBankAccount: false,
    lastReadSequenceNumber: 0,
    unheldNonReimbursableTotal: 0,
    nonReimbursableTotal: 0,
    errorFields: {},
    currency: CONST.CURRENCY.USD,
    oldPolicyName: '',
    welcomeMessage: '',
    description: '',
};

const testParentReportAction = {
    reportActionID: TEST_ACTION_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    originalMessage: {
        IOUTransactionID: TEST_TRANSACTION_ID,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
    },
    created: '2025-02-14 08:12:05.165',
    actorAccountID: 1,
    person: [{type: 'TEXT', style: 'strong', text: 'Test'}],
    message: [{type: 'COMMENT', html: '', text: '', isEdited: false, whisperedTo: [], isDeletedParentAction: false}],
};

const transactionWithoutReceipt: Transaction = {
    transactionID: TEST_TRANSACTION_ID,
    reportID: TEST_REPORT_ID,
    amount: 100,
    currency: CONST.CURRENCY.USD,
    cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
    status: CONST.TRANSACTION.STATUS.POSTED,
    created: '2025-02-14',
    inserted: '2025-02-14 08:12:19',
    merchant: 'Test',
    billable: false,
    managedCard: false,
    reimbursable: true,
    receipt: undefined,
    comment: {},
    bank: '',
    cardNumber: '',
    category: '',
    modifiedAmount: '',
    originalAmount: 0,
    parentTransactionID: '',
    posted: '',
    tag: '',
    hasEReceipt: false,
    cardID: 0,
    modifiedCreated: '',
    modifiedCurrency: '',
    modifiedMerchant: '',
    originalCurrency: '',
};

const transactionWithReceipt: Transaction = {
    ...transactionWithoutReceipt,
    receipt: {
        state: CONST.IOU.RECEIPT_STATE.OPEN,
        source: 'https://example.com/receipt.jpg',
    },
};

const transactionWithMultiPagePDFReceipt: Transaction = {
    ...transactionWithoutReceipt,
    receipt: {
        state: CONST.IOU.RECEIPT_STATE.OPEN,
        source: 'https://example.com/receipt.pdf',
        filename: 'receipt.pdf',
        pageCount: 3,
    },
};

const transactionWithScanningReceipt: Transaction = {
    ...transactionWithoutReceipt,
    receipt: {
        state: CONST.IOU.RECEIPT_STATE.SCANNING,
        source: 'https://example.com/receipt.jpg',
    },
};

// A distance expense created from start/stop waypoints renders an auto-generated map as its receipt (a "map distance receipt").
const transactionWithMapDistanceReceipt: Transaction = {
    ...transactionWithReceipt,
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
    comment: {
        waypoints: {
            waypoint0: {address: '123 Start St', lat: 40.7128, lng: -74.006, keyForList: 'start_waypoint'},
            waypoint1: {address: '456 End Ave', lat: 41.5, lng: -73.5, keyForList: 'stop_waypoint'},
        },
    },
};

// An odometer distance expense carries a real uploaded odometer photo (not a generated map), so its receipt-upload
// fallback must be preserved on a create failure so the user can still save the file they uploaded.
const transactionWithOdometerDistanceReceipt: Transaction = {
    ...transactionWithReceipt,
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
};

// The expense's own report, whose parent is the conversation the expense was created in.
const testMoneyRequestReport: Report = {
    ...testReport,
    reportID: TEST_PARENT_REPORT_ID,
    parentReportID: TEST_CHAT_REPORT_ID,
    chatReportID: TEST_CHAT_REPORT_ID,
};

const testChatReport: Report = {
    ...testReport,
    reportID: TEST_CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.CHAT,
};

function Wrapper({children}: {children: React.ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>{children}</ComposeProviders>;
}

describe('MoneyRequestReceiptView', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(async () => {
        mockReceiptImage.shouldCompleteLoad = true;
        mockReceiptImage.lastPDFPage = undefined;
        mockReceiptImage.reportPDFLoadSuccess = undefined;
        mockReceiptImage.reportPDFLoadFailure = undefined;
        mockDeviceCapabilities.hasHoverSupport = false;
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_PARENT_REPORT_ID}`, {
                [TEST_ACTION_ID]: testParentReportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithoutReceipt);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {id: TEST_POLICY_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${TEST_POLICY_ID}`, {});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_PARENT_REPORT_ID}`, testMoneyRequestReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_CHAT_REPORT_ID}`, testChatReport);
            // Signed in as the person who raised the expense unless a test says otherwise. Who the viewer is decides
            // the add button, so with no session nobody qualifies and every expense would look uneditable.
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_OWNER_ACCOUNT_ID, email: 'owner@test.com'});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        {isLoading: false, pendingField: 'reportID', hasParentPendingAction: false, expectedLayers: 0},
        {isLoading: true, pendingField: 'reportID', hasParentPendingAction: false, expectedLayers: 0},
        {isLoading: false, pendingField: 'pendingAction', hasParentPendingAction: false, expectedLayers: 1},
        {isLoading: true, pendingField: 'pendingAction', hasParentPendingAction: false, expectedLayers: 1},
        {isLoading: false, pendingField: 'receipt', hasParentPendingAction: false, expectedLayers: 1},
        {isLoading: true, pendingField: 'receipt', hasParentPendingAction: false, expectedLayers: 1},
        {isLoading: false, pendingField: 'receipt', hasParentPendingAction: true, expectedLayers: 0},
        {isLoading: true, pendingField: 'receipt', hasParentPendingAction: true, expectedLayers: 0},
    ] as const)(
        'uses $expectedLayers local receipt opacity layers for $pendingField while loading=$isLoading and parent=$hasParentPendingAction',
        async ({isLoading, pendingField, hasParentPendingAction, expectedLayers}) => {
            // Given an attached receipt with either an offline report move or a receipt edit
            mockReceiptImage.shouldCompleteLoad = !isLoading;
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    ...transactionWithMultiPagePDFReceipt,
                    pendingAction: pendingField === 'pendingAction' ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined,
                    pendingFields: pendingField === 'pendingAction' ? {} : {[pendingField]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
            });

            // When its desktop pane renders before or after the receipt finishes loading
            const view = render(
                <Wrapper>
                    <OfflineWithFeedback pendingAction={hasParentPendingAction ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined}>
                        <MoneyRequestReceiptView
                            report={testReport}
                            isDisplayedInWideRHP
                            hasParentPendingAction={hasParentPendingAction}
                        />
                    </OfflineWithFeedback>
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then moves leave the receipt unchanged and receipt edits dim it exactly once
            const receiptFeedback = view.UNSAFE_getAllByType(OfflineWithFeedback).find((feedback) => feedback.props.shouldDisableOpacity !== undefined);
            expect(receiptFeedback).toBeDefined();
            // React Test Renderer leaves props untyped, including style on nodes already identified as native Views.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            const dimmedViews = receiptFeedback?.findAll((node) => node.type === View && StyleSheet.flatten<ViewStyle>(node.props.style)?.opacity === 0.5);
            expect(dimmedViews).toHaveLength(expectedLayers);
            if (hasParentPendingAction) {
                const pendingFeedback = view.UNSAFE_getAllByType(OfflineWithFeedback).filter((feedback) => !!feedback.props.pendingAction);
                expect(pendingFeedback).toHaveLength(1);
            }
        },
    );

    it.each([
        {isLoading: true, readonly: false, hasParentPendingAction: false, errorValue: 'Edit failed', expectedLayers: 1},
        {isLoading: false, readonly: false, hasParentPendingAction: false, errorValue: 'Edit failed', expectedLayers: 1},
        {isLoading: true, readonly: true, hasParentPendingAction: false, errorValue: 'Edit failed', expectedLayers: 1},
        {isLoading: false, readonly: true, hasParentPendingAction: false, errorValue: 'Edit failed', expectedLayers: 1},
        {isLoading: true, readonly: false, hasParentPendingAction: true, errorValue: 'Edit failed', expectedLayers: 0},
        {isLoading: false, readonly: false, hasParentPendingAction: true, errorValue: 'Edit failed', expectedLayers: 0},
    ])(
        'keeps retry feedback while loading=$isLoading readonly=$readonly parent=$hasParentPendingAction error=$errorValue',
        async ({isLoading, readonly, hasParentPendingAction, errorValue, expectedLayers}) => {
            // Given an offline retry whose previous error is retained until success
            mockReceiptImage.shouldCompleteLoad = !isLoading;
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    ...transactionWithMultiPagePDFReceipt,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    errors: {edit: errorValue},
                });
            });

            // When the receipt is loading, loaded, or cannot expand because it is read-only
            const view = render(
                <Wrapper>
                    <OfflineWithFeedback pendingAction={hasParentPendingAction ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined}>
                        <MoneyRequestReceiptView
                            report={testReport}
                            isDisplayedInWideRHP
                            readonly={readonly}
                            hasParentPendingAction={hasParentPendingAction}
                        />
                    </OfflineWithFeedback>
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then pending opacity remains exactly once, without hiding the original error feedback
            const receiptFeedback = view.UNSAFE_getAllByType(OfflineWithFeedback).find((feedback) => feedback.props.shouldDisableOpacity !== undefined);
            expect(receiptFeedback).toBeDefined();
            // React Test Renderer leaves native View styles untyped.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            const dimmedViews = receiptFeedback?.findAll((node) => node.type === View && StyleSheet.flatten<ViewStyle>(node.props.style)?.opacity === 0.5);
            expect(dimmedViews).toHaveLength(expectedLayers);
            expect(receiptFeedback?.props.errors).toEqual(expect.objectContaining({edit: errorValue}));
            expect(screen.getAllByText(errorValue).length).toBeGreaterThan(0);
            if (hasParentPendingAction) {
                expect(view.UNSAFE_getAllByType(OfflineWithFeedback).filter((feedback) => !!feedback.props.pendingAction)).toHaveLength(1);
            }
        },
    );

    it.each([false, true])('handles a moved expense receipt with parent feedback %s', async (hasParentPendingAction) => {
        // Given an expense moved offline, with no receipt attached
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});
        });

        // When the desktop receipt pane renders with or without an ancestor handling opacity
        const view = render(
            <Wrapper>
                <MoneyRequestReceiptView
                    report={testReport}
                    isDisplayedInWideRHP
                    hasParentPendingAction={hasParentPendingAction}
                />
            </Wrapper>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then a report move never adds receipt feedback, regardless of ancestor feedback
        const pendingFeedback = view.UNSAFE_getAllByType(OfflineWithFeedback).filter((feedback) => !!feedback.props.pendingAction);
        expect(pendingFeedback).toHaveLength(0);
    });

    describe('wide RHP setReceiptFile flow', () => {
        it('calls setReceiptFile with the picked file when onPicked is invoked (replaceReceipt called)', async () => {
            render(
                <Wrapper>
                    <MoneyRequestReceiptView
                        report={testReport}
                        fillSpace
                        isDisplayedInWideRHP
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            const uploadButton = screen.getByLabelText(translateLocal('receipt.upload'));
            fireEvent.press(uploadButton);
            expect(mockOpenPicker).toHaveBeenCalledTimes(1);

            const firstCall = mockOpenPicker.mock.calls.at(0);
            const onPicked = firstCall?.at(0)?.onPicked;
            expect(onPicked).toBeDefined();
        });
    });

    describe('receipt page count badge', () => {
        it('does not show the page count while the receipt is still loading', async () => {
            mockReceiptImage.shouldCompleteLoad = false;
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithMultiPagePDFReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeNull();
        });

        it('shows the page count for a multi-page PDF receipt', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithMultiPagePDFReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
        });

        it('does not show the page count for a single page PDF receipt', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    ...transactionWithMultiPagePDFReceipt,
                    receipt: {...transactionWithMultiPagePDFReceipt.receipt, pageCount: 1},
                });
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 1}))).toBeNull();
        });

        // An optimistic merge that swaps a PDF for an image can leave the PDF's count behind, so the
        // badge has to follow the current file type rather than the leftover count
        it('does not show the page count when a stale count is left on an image receipt', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    ...transactionWithMultiPagePDFReceipt,
                    receipt: {...transactionWithMultiPagePDFReceipt.receipt, source: 'https://example.com/photo.jpg', filename: 'photo.jpg'},
                });
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeNull();
        });

        // An image receipt carries no page count at all, which is also what a PDF uploaded before the
        // backend started reporting one looks like
        it('does not show the page count for a receipt without one', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeNull();
        });

        // The regenerated receipt makes the old count stale
        it('does not show the page count while a map distance receipt is regenerating', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    ...transactionWithMultiPagePDFReceipt,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeNull();
        });
    });

    describe('receipt page navigation', () => {
        const renderMultiPagePDFReceipt = async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithMultiPagePDFReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();
        };

        it('flips pages once the PDF has loaded on a hover-capable device', async () => {
            // Given a multi-page PDF receipt on a device that supports hover, with its PDF already loaded
            mockDeviceCapabilities.hasHoverSupport = true;
            await renderMultiPagePDFReceipt();
            act(() => mockReceiptImage.reportPDFLoadSuccess?.());
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
            expect(mockReceiptImage.lastPDFPage).toBe(1);

            // When the user clicks next
            fireEvent.press(screen.getByLabelText(translateLocal('common.next')));
            await waitForBatchedUpdatesWithAct();

            // Then the pill's label and the page requested from the PDF overlay both move to page 2
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 2, pageCount: 3}))).toBeTruthy();
            expect(mockReceiptImage.lastPDFPage).toBe(2);

            // When the user clicks previous
            fireEvent.press(screen.getByLabelText(translateLocal('common.previous')));
            await waitForBatchedUpdatesWithAct();

            // Then it goes back to page 1
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
            expect(mockReceiptImage.lastPDFPage).toBe(1);
        });

        it('clamps the current page if the page count drops below it', async () => {
            // Given the user has flipped to the last page of a 3-page receipt
            mockDeviceCapabilities.hasHoverSupport = true;
            await renderMultiPagePDFReceipt();
            act(() => mockReceiptImage.reportPDFLoadSuccess?.());
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByLabelText(translateLocal('common.next')));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByLabelText(translateLocal('common.next')));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 3, pageCount: 3}))).toBeTruthy();

            // When the same receipt's reported page count drops to 2 (e.g. a later scan corrected it)
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {receipt: {pageCount: 2}});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the pill clamps down to the new last page, rather than showing "Page 3 of 2"
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 2, pageCount: 2}))).toBeTruthy();
        });

        it('disables the page buttons again when the receipt is replaced by a same-named file still loading', async () => {
            // Given the user has flipped to page 2 of a loaded receipt named receipt.pdf
            mockDeviceCapabilities.hasHoverSupport = true;
            await renderMultiPagePDFReceipt();
            act(() => mockReceiptImage.reportPDFLoadSuccess?.());
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByLabelText(translateLocal('common.next')));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 2, pageCount: 3}))).toBeTruthy();

            // When that receipt is replaced by a new upload with the same filename (a common case: "receipt.pdf"
            // uploaded twice) and a different source, before the new file's own load has been reported
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    receipt: {...transactionWithMultiPagePDFReceipt.receipt, source: 'https://example.com/receipt-replacement.pdf'},
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the pill resets to page 1 with both buttons disabled, instead of staying on the old page 2 as if
            // the new file were already loaded
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
            expect(screen.getByLabelText(translateLocal('common.next'))).toBeDisabled();
            expect(screen.getByLabelText(translateLocal('common.previous'))).toBeDisabled();
        });

        it('disables the page buttons while the PDF is still loading', async () => {
            // Given a multi-page PDF receipt on a hover-capable device, whose PDF has not loaded yet
            mockDeviceCapabilities.hasHoverSupport = true;

            // When the receipt view renders
            await renderMultiPagePDFReceipt();

            // Then the pill shows right away (so it doesn't change size once it can flip), but both buttons are
            // disabled, because until the PDF loads only the page 1 thumbnail exists and there is nothing to flip to
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
            expect(screen.getByLabelText(translateLocal('common.next'))).toBeDisabled();
            expect(screen.getByLabelText(translateLocal('common.previous'))).toBeDisabled();
        });

        it('falls back to the static badge when the PDF fails to load', async () => {
            // Given a multi-page PDF receipt on a hover-capable device
            mockDeviceCapabilities.hasHoverSupport = true;
            await renderMultiPagePDFReceipt();

            // When its PDF fails to load
            act(() => mockReceiptImage.reportPDFLoadFailure?.());
            await waitForBatchedUpdatesWithAct();

            // Then the view falls back to the plain static badge instead of a pill stuck disabled forever, because
            // only the page 1 thumbnail exists and there is nothing to flip to
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
            expect(screen.queryByLabelText(translateLocal('common.next'))).toBeNull();
        });

        it('keeps the static badge on devices without hover support', async () => {
            // Given a multi-page PDF receipt on a device without hover support

            // When the receipt view renders
            await renderMultiPagePDFReceipt();

            // Then the static badge shows instead of the pill, because without hover support the real PDF is never
            // drawn over the thumbnail, so there is no page to flip to (and nothing to report as loaded)
            expect(screen.getByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeTruthy();
            expect(screen.queryByLabelText(translateLocal('common.next'))).toBeNull();
            expect(mockReceiptImage.lastPDFPage).toBeUndefined();
        });

        it('does not show the page count for a settled map distance receipt', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                    ...transactionWithMultiPagePDFReceipt,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                });
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('receipt.pageCount', {page: 1, pageCount: 3}))).toBeNull();
        });
    });

    describe('receipt action buttons visibility', () => {
        it('does not show action buttons when transaction has no receipt', async () => {
            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeNull();
            expect(screen.queryByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeNull();
        });

        it('shows action buttons when transaction has a receipt', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeTruthy();
            expect(screen.getByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeTruthy();
        });

        it('shows action buttons when receipt is scanning', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithScanningReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeTruthy();
            expect(screen.getByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeTruthy();
        });

        it('does not show action buttons in readonly mode', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView
                        report={testReport}
                        readonly
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeNull();
            expect(screen.queryByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeNull();
        });

        it('hides the add button but keeps the expand button for someone who may not edit the expense', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
                // Invited to look at an expense somebody else raised, as in the reported flow.
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_OTHER_ACCOUNT_ID, email: 'invited@test.com'});
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeNull();
            expect(screen.getByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeTruthy();
        });

        it('shows action buttons to the person who raised the expense', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeTruthy();
            expect(screen.getByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeTruthy();
        });

        it('hides both buttons when the expense is on its way out', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
                // Deleting the expense marks the action that created it, which puts the whole report beyond reach.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_PARENT_REPORT_ID}`, {
                    [TEST_ACTION_ID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                });
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeNull();
            expect(screen.queryByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeNull();
        });

        it('hides both buttons for an anonymous viewer', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
                await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeNull();
            expect(screen.queryByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeNull();
        });

        it('hides both buttons on an archived report', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
                // An IOU thread, because archiving leaves an expense report's receipts reachable on purpose.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_PARENT_REPORT_ID}`, {type: CONST.REPORT.TYPE.IOU});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${TEST_REPORT_ID}`, {private_isArchived: '2025-02-14 08:12:19'});
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={{...testReport, type: CONST.REPORT.TYPE.CHAT}} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeNull();
            expect(screen.queryByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeNull();
        });

        it('shows both action buttons for a map distance receipt', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithMapDistanceReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={testReport} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(translateLocal('accessibilityHints.viewAttachment'))).toBeTruthy();
            expect(screen.getByLabelText(translateLocal('receipt.addAdditionalReceipt'))).toBeTruthy();
        });
    });

    // A report-creation failure sets report.errorFields.createChat. Because a receipt is present, the view synthesizes a
    // fallback receipt-upload error - but distance expenses only carry a generated map receipt, so they must not surface it.
    describe('fallback receipt-upload error on report-creation failure', () => {
        const reportWithCreationError: Report = {
            ...testReport,
            errorFields: {
                createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage', 1739520725165000),
            },
        };

        it('shows the receipt-upload error for a regular receipt expense', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={reportWithCreationError} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('iou.error.receiptUploadFailedSaveOnlyMessage'))).toBeTruthy();
            expect(screen.getByText(translateLocal('common.save'))).toBeTruthy();
        });

        it('does not show the receipt-upload error for a distance expense', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithMapDistanceReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={reportWithCreationError} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('iou.error.receiptUploadFailedSaveOnlyMessage'))).toBeNull();
            expect(screen.queryByText(translateLocal('common.save'))).toBeNull();
        });

        it('shows the receipt-upload error for an odometer distance expense (real uploaded file)', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, transactionWithOdometerDistanceReceipt);
            });
            await waitForBatchedUpdatesWithAct();

            render(
                <Wrapper>
                    <MoneyRequestReceiptView report={reportWithCreationError} />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('iou.error.receiptUploadFailedSaveOnlyMessage'))).toBeTruthy();
            expect(screen.getByText(translateLocal('common.save'))).toBeTruthy();
        });
    });
});
