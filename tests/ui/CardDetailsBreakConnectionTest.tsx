import {act, render, waitFor} from '@testing-library/react-native';

import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {ModalStateChangePayload} from '@components/Modal/Global/ModalContext';

import useCardsList from '@hooks/useCardsList';
import useEnvironment from '@hooks/useEnvironment';
import useOnyx from '@hooks/useOnyx';

import Navigation from '@navigation/Navigation';

import PersonalCardDetailsHeaderMenu from '@pages/settings/Wallet/PersonalCardDetailsHeaderMenu';
import PersonalCardDetailsPage from '@pages/settings/Wallet/PersonalCardDetailsPage';
import DynamicWorkspaceCompanyCardDetailsPage from '@pages/workspace/companyCards/DynamicWorkspaceCompanyCardDetailsPage';
import {getExportMenuItem} from '@pages/workspace/companyCards/utils';

import {deletePersonalCard} from '@userActions/Card';
import {unassignWorkspaceCompanyCard} from '@userActions/CompanyCards';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CompanyCardFeed, Report, Transaction} from '@src/types/onyx';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';

import type * as CardSelectors from '@selectors/Card';
import type {ComponentProps} from 'react';
import type {GestureResponderEvent} from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

const mockShowDelegateNoAccessModal = jest.fn();
const mockShowConfirmModal = jest.fn<Promise<ModalStateChangePayload>, [unknown]>();

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: jest.fn(() => ({isActingAsDelegate: false, isDelegateAccessRestricted: false})),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal}),
}));

jest.mock('@components/Button', () => jest.fn(() => null));
jest.mock('@components/CardUnsubmittedTransactionsPrompt', () => jest.fn(() => null));
jest.mock('@components/FormHelpMessage', () => jest.fn(() => null));
jest.mock('@components/ImageSVG', () => jest.fn(() => null));
jest.mock('@components/MenuItem', () =>
    Object.assign(
        jest.fn(() => null),
        {Root: jest.fn(() => null), BrickRoadIndicator: jest.fn(() => null)},
    ),
);
jest.mock('@components/MenuItem/presets/MenuItemAction', () => jest.fn(() => null));
jest.mock('@components/MenuItem/presets/MenuItemField', () => jest.fn(() => null));
jest.mock('@components/MenuItemWithTopDescription', () => jest.fn(() => null));
jest.mock('@components/Modal/Global/ModalContext', () => ({ModalActions: {CONFIRM: 'CONFIRM', CLOSE: 'CLOSE'}}));
jest.mock('@components/OfflineWithFeedback', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/PlaidCardFeedIcon', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/ScrollView', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@hooks/useCardFeeds', () => () => [undefined]);
jest.mock('@hooks/useCardsList', () => jest.fn());
jest.mock('@hooks/useCompanyCardIcons', () => ({useCompanyCardFeedIcons: () => ({})}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({}));
jest.mock('@hooks/useDynamicBackPath', () => () => '');
jest.mock('@hooks/useEnvironment', () => jest.fn());
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (phone: string) => phone, getLocalDateFromDatetime: () => new Date()}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/usePolicy', () => () => ({policyAccountID: 1}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: true}));
jest.mock('@hooks/useScreenBoundDynamicRoute', () => () => (dynamicRouteSuffix: string) => dynamicRouteSuffix);
jest.mock('@hooks/useThemeIllustrations', () => () => ({}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@libs/CardNavigationUtils', () => jest.fn());
jest.mock('@libs/CardUtils', () => ({
    getCardFeedIcon: jest.fn(),
    getCardFeedTextColor: jest.fn(),
    getCardLastUpdated: () => ({text: ''}),
    getCompanyCardCustomName: jest.fn(),
    getCompanyCardFeed: (feed: string) => feed,
    getCompanyFeeds: () => ({}),
    getDefaultCardName: jest.fn(),
    getDomainOrWorkspaceAccountID: () => 1,
    getPlaidInstitutionIconUrl: () => '',
    hasCardConnectionIssue: () => false,
    isPersonalCard: () => true,
    maskCardNumber: () => '',
}));
jest.mock('@libs/ErrorUtils', () => ({getLatestErrorField: () => ({})}));
jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => jest.fn());
jest.mock('@libs/PersonalDetailsUtils', () => ({temporaryGetDisplayNameOrDefault: () => ''}));
jest.mock('@libs/PolicyUtils', () => ({getConnectedIntegration: () => undefined}));
jest.mock('@libs/ReportUtils', () => ({...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'), getIntegrationIcon: jest.fn()}));
jest.mock('@navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn(), setNavigationActionToMicrotaskQueue: jest.fn()}));
jest.mock('@pages/ErrorPage/NotFoundPage', () => jest.fn(() => null));
jest.mock('@pages/settings/Wallet/CardDetailsActionButtons', () => ({
    __esModule: true,
    default: jest.fn(() => null),
    CardDetailsActionButton: Object.assign(
        jest.fn(() => null),
        {Icon: jest.fn(() => null), Text: jest.fn(() => null)},
    ),
}));
jest.mock('@pages/settings/Wallet/PersonalCardDetailsHeaderMenu', () => jest.fn(() => null));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@pages/workspace/companyCards/utils', () => ({getExportMenuItem: jest.fn(() => undefined)}));
jest.mock('@selectors/Card', () => ({
    companyCardCustomNamesSelector: jest.fn(),
    cardByIdSelector: jest.requireActual<typeof CardSelectors>('@selectors/Card').cardByIdSelector,
}));
jest.mock('@userActions/Card', () => ({clearCardErrorField: jest.fn(), deletePersonalCard: jest.fn(), syncCard: jest.fn(), unassignCard: jest.fn()}));
jest.mock('@userActions/CompanyCards', () => ({clearCompanyCardErrorField: jest.fn(), unassignWorkspaceCompanyCard: jest.fn(), updateWorkspaceCompanyCard: jest.fn()}));

type PersonalCardDetailsPageProps = ComponentProps<typeof PersonalCardDetailsPage>;
type DynamicWorkspaceCompanyCardDetailsPageProps = ComponentProps<typeof DynamicWorkspaceCompanyCardDetailsPage>;

const CARD_ID = '1';
const TRANSACTION_ID = '10';
const REPORT_ID = '20';
const MOCK_BANK = CONST.COMPANY_CARD.FEED_BANK_NAME.MOCK_BANK;
const QA_API_ROOT = 'https://qa.exops.io/';

type ServerRow = {
    environment: ValueOf<typeof CONST.ENVIRONMENT>;
    storedServer: ValueOf<typeof CONST.SERVER> | undefined;
    isUsingLocalWeb: boolean;
    shouldShowBreakConnection: boolean;
};

const SERVER_ROWS: ServerRow[] = [
    {environment: CONST.ENVIRONMENT.PRODUCTION, storedServer: CONST.SERVER.PRODUCTION, isUsingLocalWeb: false, shouldShowBreakConnection: false},
    {environment: CONST.ENVIRONMENT.PRODUCTION, storedServer: undefined, isUsingLocalWeb: false, shouldShowBreakConnection: false},
    {environment: CONST.ENVIRONMENT.PRODUCTION, storedServer: CONST.SERVER.QA, isUsingLocalWeb: false, shouldShowBreakConnection: false},
    {environment: CONST.ENVIRONMENT.PRODUCTION, storedServer: CONST.SERVER.STAGING, isUsingLocalWeb: false, shouldShowBreakConnection: true},
    {environment: CONST.ENVIRONMENT.PRODUCTION, storedServer: CONST.SERVER.PRODUCTION, isUsingLocalWeb: true, shouldShowBreakConnection: true},
    {environment: CONST.ENVIRONMENT.STAGING, storedServer: undefined, isUsingLocalWeb: false, shouldShowBreakConnection: true},
    {environment: CONST.ENVIRONMENT.QA, storedServer: CONST.SERVER.PRODUCTION, isUsingLocalWeb: false, shouldShowBreakConnection: true},
    {environment: CONST.ENVIRONMENT.DEV, storedServer: CONST.SERVER.QA, isUsingLocalWeb: false, shouldShowBreakConnection: true},
];

function setUpServer({environment, storedServer, isUsingLocalWeb}: Omit<ServerRow, 'shouldShowBreakConnection'>, cardList?: Record<string, Card>) {
    jest.replaceProperty(CONFIG, 'IS_USING_LOCAL_WEB', isUsingLocalWeb);
    jest.replaceProperty(CONFIG.EXPENSIFY, 'QA_API_ROOT', QA_API_ROOT);
    jest.mocked(useEnvironment).mockReturnValue({
        environment,
        environmentURL: CONST.NEW_EXPENSIFY_URL,
        isProduction: environment === CONST.ENVIRONMENT.PRODUCTION,
        isDevelopment: environment === CONST.ENVIRONMENT.DEV,
    });
    jest.mocked(useOnyx).mockImplementation((key, options) => {
        if (key === ONYXKEYS.ACTIVE_SERVER) {
            return [storedServer, {status: 'loaded'}];
        }
        if (key === ONYXKEYS.CARD_LIST) {
            const value = options?.selector ? options.selector(cardList) : cardList;
            return [value && typeof value === 'object' ? value : undefined, {status: 'loaded'}];
        }
        return [undefined, {status: 'loaded'}];
    });
}

function createCard(bank: CompanyCardFeed): Card {
    return createMock<Card>({cardID: Number(CARD_ID), bank, accountID: 1});
}

function renderPersonalCardDetailsPage() {
    render(
        <PersonalCardDetailsPage
            route={createMock<PersonalCardDetailsPageProps['route']>({params: {cardID: CARD_ID}})}
            navigation={createMock<PersonalCardDetailsPageProps['navigation']>({})}
        />,
    );
    return jest.mocked(PersonalCardDetailsHeaderMenu).mock.lastCall?.[0].shouldShowBreakConnection;
}

function renderWorkspaceCompanyCardDetailsPage(bank: CompanyCardFeed) {
    jest.mocked(useCardsList).mockReturnValue([{[CARD_ID]: createCard(bank)}, {status: 'loaded'}]);
    render(
        <DynamicWorkspaceCompanyCardDetailsPage
            route={createMock<DynamicWorkspaceCompanyCardDetailsPageProps['route']>({
                params: {policyID: 'policy', feed: `${bank}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}1`, cardID: CARD_ID},
            })}
            navigation={createMock<DynamicWorkspaceCompanyCardDetailsPageProps['navigation']>({})}
        />,
    );
    return jest.mocked(MenuItemAction).mock.calls.some(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.BREAK_CONNECTION);
}

describe('Card details "Break connection" visibility', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    describe('PersonalCardDetailsPage', () => {
        it.each(SERVER_ROWS)(
            'sets "Break connection" to $shouldShowBreakConnection for a Mock Bank card in $environment with $storedServer stored and local web $isUsingLocalWeb',
            ({shouldShowBreakConnection, ...server}) => {
                // Given a Mock Bank personal card and the runtime env, stored server and local web flag from the row
                setUpServer(server, {[CARD_ID]: createCard(MOCK_BANK)});

                // When the personal card details page renders
                const isBreakConnectionShown = renderPersonalCardDetailsPage();

                // Then "Break connection" shows only on a non-production server or local web
                expect(isBreakConnectionShown).toBe(shouldShowBreakConnection);
            },
        );

        it('hides "Break connection" for a real bank card on a non-production server', () => {
            // Given a real bank card while staging is the active server
            setUpServer(
                {environment: CONST.ENVIRONMENT.STAGING, storedServer: CONST.SERVER.STAGING, isUsingLocalWeb: false},
                {[CARD_ID]: createCard(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE)},
            );

            // When the personal card details page renders
            const isBreakConnectionShown = renderPersonalCardDetailsPage();

            // Then "Break connection" stays hidden because it only exists to test Mock Bank cards
            expect(isBreakConnectionShown).toBe(false);
        });
    });

    describe('DynamicWorkspaceCompanyCardDetailsPage', () => {
        it.each(SERVER_ROWS)(
            'sets "Break connection" to $shouldShowBreakConnection for a Mock Bank feed in $environment with $storedServer stored and local web $isUsingLocalWeb',
            ({shouldShowBreakConnection, ...server}) => {
                // Given a Mock Bank workspace card and the runtime env, stored server and local web flag from the row
                setUpServer(server);

                // When the workspace card details page renders
                const isBreakConnectionShown = renderWorkspaceCompanyCardDetailsPage(MOCK_BANK);

                // Then "Break connection" shows only on a non-production server or local web
                expect(isBreakConnectionShown).toBe(shouldShowBreakConnection);
            },
        );

        it('hides "Break connection" for a real bank feed on a non-production server', () => {
            // Given a real bank feed while staging is the active server
            setUpServer({environment: CONST.ENVIRONMENT.STAGING, storedServer: CONST.SERVER.STAGING, isUsingLocalWeb: false});

            // When the workspace card details page renders
            const isBreakConnectionShown = renderWorkspaceCompanyCardDetailsPage(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);

            // Then "Break connection" stays hidden because it only exists to test Mock Bank feeds
            expect(isBreakConnectionShown).toBe(false);
        });
    });
});

describe('Company-card details unassignment access', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setUpServer({environment: CONST.ENVIRONMENT.STAGING, storedServer: CONST.SERVER.STAGING, isUsingLocalWeb: false});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('keeps details readable but blocks a Limited Copilot before destructive confirmation', async () => {
        // Given a Limited Copilot viewing an assigned company card directly
        jest.mocked(useDelegateNoAccessState).mockReturnValue({isActingAsDelegate: true, isDelegateAccessRestricted: true});
        renderWorkspaceCompanyCardDetailsPage(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
        const unassignOption = jest.mocked(MenuItemAction).mock.calls.find(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.UNASSIGN_CARD)?.[0];
        expect(unassignOption).toBeDefined();

        // When they request unassignment
        await act(async () => unassignOption?.onPress?.(createMock<GestureResponderEvent>({})));

        // Then only the no-access modal opens, without changing the card or leaving its details
        expect(mockShowDelegateNoAccessModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(unassignWorkspaceCompanyCard).not.toHaveBeenCalled();
        expect(Navigation.setNavigationActionToMicrotaskQueue).not.toHaveBeenCalled();
    });

    it('lets a Full Copilot unassign after confirming', async () => {
        // Given a Full Copilot who confirms the destructive prompt
        jest.mocked(useDelegateNoAccessState).mockReturnValue({isActingAsDelegate: true, isDelegateAccessRestricted: false});
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        renderWorkspaceCompanyCardDetailsPage(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
        const unassignOption = jest.mocked(MenuItemAction).mock.calls.find(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.UNASSIGN_CARD)?.[0];

        // When they request unassignment and resolve confirmation
        await act(async () => unassignOption?.onPress?.(createMock<GestureResponderEvent>({})));

        // Then assignment changes only after explicit confirmation, without a delegate warning
        expect(mockShowDelegateNoAccessModal).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(unassignWorkspaceCompanyCard).toHaveBeenCalledTimes(1);
    });
});

describe('Company-card details export account access', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setUpServer({environment: CONST.ENVIRONMENT.STAGING, storedServer: CONST.SERVER.STAGING, isUsingLocalWeb: false});
        jest.mocked(getExportMenuItem).mockReturnValue({
            description: 'Export account',
            shouldShowMenuItem: true,
            exportType: CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT,
            data: [],
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    function getExportRowProps() {
        return jest.mocked(MenuItem.Root).mock.calls.find(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.CARD_EXPORT)?.[0];
    }

    it('shows a Limited Copilot the no-access modal instead of opening the picker, even from a new tab', () => {
        // Given a Limited Copilot, whom Auth rejects on SetCardExportAccount, viewing a card with an export account row
        jest.mocked(useDelegateNoAccessState).mockReturnValue({isActingAsDelegate: true, isDelegateAccessRestricted: true});
        renderWorkspaceCompanyCardDetailsPage(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
        const exportRow = getExportRowProps();

        // When they press the row
        act(() => exportRow?.onPress?.(createMock<GestureResponderEvent>({})));

        // Then only the modal opens, and the row has no link that Cmd+click could open in a new tab
        expect(mockShowDelegateNoAccessModal).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(exportRow?.linkRoute).toBeUndefined();
    });

    it('lets a Full Copilot open the picker by press or link', () => {
        // Given a Full Copilot viewing a card with an export account row
        jest.mocked(useDelegateNoAccessState).mockReturnValue({isActingAsDelegate: true, isDelegateAccessRestricted: false});
        renderWorkspaceCompanyCardDetailsPage(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
        const exportRow = getExportRowProps();

        // When they press the row
        act(() => exportRow?.onPress?.(createMock<GestureResponderEvent>({})));

        // Then the picker opens, and the same route is available as a link
        expect(mockShowDelegateNoAccessModal).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(exportRow?.linkRoute).toBeDefined();
    });
});

describe('PersonalCardDetailsPage card deletion', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    afterEach(() => {
        jest.mocked(Navigation.goBack).mockReset();
    });

    it('passes the latest stored layout, transactions and reports to the card delete after the confirmation', async () => {
        // Given a CSV imported personal card with a saved column layout and an expense on an open report, read through the real useOnyx so the stored values reach the page
        const savedColumnLayout = createMock<SavedCSVColumnLayoutData>({name: 'Original upload'});
        const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID, cardID: Number(CARD_ID), reportID: REPORT_ID});
        const report = createMock<Report>({reportID: REPORT_ID});
        setUpServer({environment: CONST.ENVIRONMENT.PRODUCTION, storedServer: CONST.SERVER.PRODUCTION, isUsingLocalWeb: false});
        jest.mocked(useOnyx).mockImplementation(jest.requireActual<{default: typeof useOnyx}>('@hooks/useOnyx').default);
        await Onyx.multiSet({
            [ONYXKEYS.CARD_LIST]: {[CARD_ID]: createCard(CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD)},
            [ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST]: {[CARD_ID]: savedColumnLayout},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const latestColumnLayout = createMock<SavedCSVColumnLayoutData>({name: 'Latest upload'});
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        jest.mocked(Navigation.goBack).mockImplementation((_backToRoute, options) => {
            Onyx.set(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST, {[CARD_ID]: latestColumnLayout}).then(() => options?.afterTransition?.());
        });
        renderPersonalCardDetailsPage();

        // When the user deletes the card and confirms, and the saved layout changes before the page finishes closing
        jest.mocked(PersonalCardDetailsHeaderMenu).mock.lastCall?.[0].onDeleteCard();

        // Then the delete gets the latest stored layout, transactions and reports, so it can remove the card's expenses and put them back if the delete fails
        await waitFor(() =>
            expect(deletePersonalCard).toHaveBeenCalledWith(
                expect.objectContaining({
                    cardID: Number(CARD_ID),
                    savedColumnLayout: latestColumnLayout,
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`]: expect.objectContaining({transactionID: TRANSACTION_ID})},
                    allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: expect.objectContaining({reportID: REPORT_ID})},
                }),
            ),
        );
    });
});
