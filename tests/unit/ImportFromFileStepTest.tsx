import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as Link from '@libs/actions/Link';
import localFileDownload from '@libs/localFileDownload';
import Navigation from '@libs/Navigation/Navigation';

import ImportFromFileStep from '@pages/workspace/companyCards/addNew/ImportFromFileStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'import-from-file-step-test-policy';

// The inline template download is a client-side file write, and the help guide opens an external link.
// Stub both so the test asserts the presses are wired up without touching the filesystem or the browser.
jest.mock('@libs/localFileDownload');

jest.mock('@react-navigation/native', () => {
    // jest.requireActual returns `any` for the untyped React Navigation module
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');

    // Spreading the untyped requireActual result is intentional for this navigation mock
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useNavigation: () => ({
            navigate: jest.fn(),
            goBack: jest.fn(),
            addListener: () => jest.fn(),
            isFocused: () => true,
        }),
        useIsFocused: () => true,
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
        useRoute: () => ({key: 'test-route', name: 'Workspace_Company_Cards_Add_New', params: {policyID: POLICY_ID}}),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    getTopmostReportId: jest.fn(() => undefined),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenFromNavigationState: jest.fn(),
    dismissModal: jest.fn(),
}));

function renderImportFromFileStep() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ImportFromFileStep />
        </ComposeProviders>,
    );
}

describe('ImportFromFileStep inline help links', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
        renderImportFromFileStep();
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('renders the template link as a Pressable button that triggers the client-side CSV download', () => {
        const templateLink = screen.getByTestId('ImportFromFileStep-TemplateLink');

        // A Pressable-backed link (not a bare inline <Text>/ClickableSpan) so it gets a real native touch target on Android.
        expect(templateLink).toHaveProp('role', CONST.ROLE.BUTTON);

        fireEvent.press(templateLink);
        expect(localFileDownload).toHaveBeenCalledTimes(1);
    });

    it('renders the help guide link as a Pressable that keeps its href and opens the help guide', () => {
        const openLinkSpy = jest.spyOn(Link, 'openLink').mockImplementation(() => {});
        const helpGuideLink = screen.getByTestId('ImportFromFileStep-HelpGuideLink');

        // Retains href so web renders a real <a> (native link behavior), while still routing through onPress on every platform.
        expect(helpGuideLink).toHaveProp('role', CONST.ROLE.LINK);
        expect(helpGuideLink).toHaveProp('href', CONST.COMPANY_CARDS_CREATE_FILE_FEED_HELP_URL);

        fireEvent.press(helpGuideLink);
        expect(openLinkSpy).toHaveBeenCalledWith(CONST.COMPANY_CARDS_CREATE_FILE_FEED_HELP_URL, expect.any(String), false, undefined);
    });
});

describe('ImportFromFileStep default names', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it('stores the first default and advances without requiring a name edit', async () => {
        // Given a workspace with no existing feeds
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {policyAccountID: 123});
        renderImportFromFileStep();
        await waitForBatchedUpdatesWithAct();

        // When the user accepts the prefilled name
        expect(screen.getByText('Company Card Upload 1')).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Next'));

        // Then both the upload screen and its draft use that name
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS_IMPORT_SPREADSHEET.getRoute(POLICY_ID));
        expect((await Onyx.get(ONYXKEYS.ADD_NEW_COMPANY_CARD))?.data?.companyCardLayoutName).toBe('Company Card Upload 1');
    });

    it('finds gaps using layout names and optimistic nicknames only in the owning domain', async () => {
        // Given a domain import whose workspace has an unrelated upload with the missing number
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {policyAccountID: 123});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`, {
            settings: {companyCardNicknames: {ccupload: 'Company Card Upload 2'}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}456`, {
            settings: {
                companyCardNicknames: {ccupload: 'Company Card Upload 1'},
                companyCards: {ccupload1: {uploadLayoutSettings: {layoutName: 'Company Card Upload 3'}}},
            },
        });
        await Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {data: {domainAccountID: 456}});

        // When a default is generated
        renderImportFromFileStep();
        await waitForBatchedUpdatesWithAct();

        // Then workspace names do not reserve a number in the domain
        expect(screen.getByText('Company Card Upload 2')).toBeOnTheScreen();
    });

    it('frees the number of a renamed feed even though its layout name keeps it', async () => {
        // Given a feed imported as "Company Card Upload 1" and then renamed, which only updates its nickname
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {policyAccountID: 123});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`, {
            settings: {
                companyCardNicknames: {ccupload1: 'Amex'},
                companyCards: {ccupload1: {uploadLayoutSettings: {layoutName: 'Company Card Upload 1'}}},
            },
        });

        // When a default is generated
        renderImportFromFileStep();
        await waitForBatchedUpdatesWithAct();

        // Then the stale layout name does not reserve the number
        expect(screen.getByText('Company Card Upload 1')).toBeOnTheScreen();
    });

    it.each(['My custom feed', ''])('preserves an existing draft name %p, including after remount', async (name) => {
        // Given an edited draft, including a deliberately cleared name
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {policyAccountID: 123});
        await Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {data: {companyCardLayoutName: name}});
        const page = renderImportFromFileStep();
        await waitForBatchedUpdatesWithAct();

        // When the settings step is revisited
        page.unmount();
        renderImportFromFileStep();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Next'));

        // Then initialization never replaces the edit, and empty names still block Next
        expect((await Onyx.get(ONYXKEYS.ADD_NEW_COMPANY_CARD))?.data?.companyCardLayoutName).toBe(name);
        if (name) {
            expect(Navigation.navigate).toHaveBeenCalled();
        } else {
            expect(Navigation.navigate).not.toHaveBeenCalled();
        }
    });
});
