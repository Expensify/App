import {act, fireEvent, render, renderHook, screen, waitFor, within} from '@testing-library/react-native';

import Badge from '@components/Badge';
import type {ButtonProps} from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import ComposeProviders from '@components/ComposeProviders';
import Icon from '@components/Icon';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnboardingHeader from '@components/OnboardingHeader';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PressableWithoutFeedback} from '@components/Pressable';
import RadioButton from '@components/RadioButton';
import ScreenWrapper from '@components/ScreenWrapper';
import BaseSearchBar from '@components/SearchBar/BaseSearchBar';
import CompactSearchBar from '@components/SearchBar/CompactSearchBar';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';
import * as useShouldFooterBeInsideListModule from '@hooks/useShouldFooterBeInsideList';
import * as useThemeModule from '@hooks/useTheme';

import type {OnboardingFeatureMapItem} from '@libs/actions/Welcome/OnboardingFeatures';
import * as Browser from '@libs/Browser';
import {isOnboardingAccountingWaitlist} from '@libs/IntegrationWaitlistUtils';
import Navigation from '@libs/Navigation/Navigation';

import AccountingOptionRow from '@pages/OnboardingAccounting/AccountingOptionRow';
import type {AccountingOption} from '@pages/OnboardingAccounting/accountingOptions';
import accountingOptions from '@pages/OnboardingAccounting/accountingOptions';
import AccountingSoftwareIcon from '@pages/OnboardingAccounting/AccountingSoftwareIcon';
import BaseOnboardingAccounting from '@pages/OnboardingAccounting/BaseOnboardingAccounting';
import BaseOnboardingInterestedFeatures from '@pages/OnboardingInterestedFeatures/BaseOnboardingInterestedFeatures';
import AccountingIntegrationWaitlistCard from '@pages/workspace/connections/AccountingIntegrationWaitlistCard';
import ConnectionCard from '@pages/workspace/connections/ConnectionCard';
import ConnectionsGrid from '@pages/workspace/connections/ConnectionsGrid';
import IntegrationWaitlistCard from '@pages/workspace/connections/IntegrationWaitlistCard';
import useAccountingConnectionListings from '@pages/workspace/connections/useAccountingConnectionListings';

// eslint-disable-next-line no-restricted-imports -- Regression fixtures verify both theme foregrounds independently of the current page theme.
import themes from '@styles/theme';
import FontUtils from '@styles/utils/FontUtils';

import CONST from '@src/CONST';
import type {OnboardingAccounting} from '@src/CONST';
import type {OnboardingModalNavigatorParamList} from '@src/libs/Navigation/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type Beta from '@src/types/onyx/Beta';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {ScrollViewProps, ViewProps, ViewStyle} from 'react-native';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
// eslint-disable-next-line no-restricted-imports -- Inspect the scroll viewport containing all keyboard-sensitive content.
import {ScrollView, StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';

import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type MockCompleteOnboardingParams = {
    featuresMap: OnboardingFeatureMapItem[];
    userReportedIntegration?: string | null;
    userReportedIntegrationName?: string;
    waitlistConnectionName?: string;
};

const mockCompleteOnboardingFlow = jest.fn<void, [MockCompleteOnboardingParams]>();
jest.mock('@hooks/useCompleteOnboarding', () => () => ({completeOnboardingFlow: mockCompleteOnboardingFlow, isLoading: false}));
const mockIsBetaEnabled = jest.fn<boolean, [Beta]>(() => true);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: mockIsBetaEnabled}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: true, showReadOnlyModal: jest.fn()}));
jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});
jest.mock('@pages/workspace/accounting/AccountingContext', () => ({
    useAccountingActions: () => ({startIntegrationFlow: jest.fn()}),
    useAccountingState: () => ({activeIntegration: undefined, popoverAnchorRefs: {current: {}}}),
}));
TestHelper.setupGlobalFetchMock();

const Stack = createStackNavigator<OnboardingModalNavigatorParamList>();
const navigate = jest.spyOn(Navigation, 'navigate');
const goBack = jest.spyOn(Navigation, 'goBack');
const isMobileSafari = jest.spyOn(Browser, 'isMobileSafari');
jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);

function renderInterestedFeaturesPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <NavigationContainer>
                <Stack.Navigator initialRouteName={SCREENS.ONBOARDING.INTERESTED_FEATURES}>
                    <Stack.Screen name={SCREENS.ONBOARDING.INTERESTED_FEATURES}>
                        {(props) => (
                            <BaseOnboardingInterestedFeatures
                                {...props}
                                shouldUseNativeStyles={false}
                            />
                        )}
                    </Stack.Screen>
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
}

function renderAccountingPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <NavigationContainer>
                <Stack.Navigator initialRouteName={SCREENS.ONBOARDING.ACCOUNTING}>
                    <Stack.Screen name={SCREENS.ONBOARDING.ACCOUNTING}>
                        {(props) => (
                            <BaseOnboardingAccounting
                                {...props}
                                shouldUseNativeStyles={false}
                            />
                        )}
                    </Stack.Screen>
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
}

function searchFor(query: string) {
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.search')), query);
}

function continueOnboarding() {
    fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));
}

function ConnectionsTestWrapper({children}: ChildrenProps) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>{children}</ComposeProviders>;
}

describe('Onboarding interested features and accounting pages', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => {
        mockIsBetaEnabled.mockReturnValue(true);
        isMobileSafari.mockReturnValue(false);
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue({
            isSmallScreenWidth: false,
            shouldUseNarrowLayout: false,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: true,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: true,
            isInLandscapeMode: false,
        } satisfies ResponsiveLayoutResult);
    });
    afterEach(async () => {
        await act(async () => Onyx.clear());
        jest.clearAllMocks();
    });

    it('navigates to accounting when accounting remains enabled', async () => {
        // Given the default feature selection
        renderInterestedFeaturesPage();
        await waitForBatchedUpdatesWithAct();
        // When continuing
        continueOnboarding();
        // Then accounting is shown before onboarding completes
        expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_ACCOUNTING.getRoute());
        expect(mockCompleteOnboardingFlow).not.toHaveBeenCalled();
    });

    it('clears the accounting draft and completes immediately when accounting is disabled', async () => {
        // Given a draft from a previous visit
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Acme Books'}));
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, 'dualEntry'));
        renderInterestedFeaturesPage();
        await waitForBatchedUpdatesWithAct();
        // When accounting is disabled
        fireEvent.press(screen.getByRole(CONST.ROLE.CHECKBOX, {name: TestHelper.translateLocal('workspace.moreFeatures.connections.title')}));
        continueOnboarding();
        // Then it is not submitted as a selected integration
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledTimes(1));
        expect(mockCompleteOnboardingFlow.mock.calls.at(0)?.at(0)?.userReportedIntegration).toBeUndefined();
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT)).toBeUndefined();
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBeUndefined();
    });

    it('offers HR unselected and completes onboarding with HR off when the user leaves it alone', async () => {
        // Given a user who reaches the interested features step for the first time
        renderInterestedFeaturesPage();
        await waitForBatchedUpdatesWithAct();

        // Then the HR tile is offered without being preselected, because HR is optional
        const hrCheckbox = screen.getByRole(CONST.ROLE.CHECKBOX, {name: TestHelper.translateLocal('workspace.common.hr')});
        expect(hrCheckbox).not.toBeChecked();

        // When they turn accounting off so Continue completes onboarding, and continue without touching HR
        const accountingCheckbox = screen.getByRole(CONST.ROLE.CHECKBOX, {name: TestHelper.translateLocal('workspace.moreFeatures.connections.title')});
        fireEvent.press(accountingCheckbox);
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        // Then onboarding completes with HR sent as off, so the workspace isn't created on Control because of HR
        await waitFor(() => {
            expect(mockCompleteOnboardingFlow).toHaveBeenCalledTimes(1);
        });
        const featuresMap = mockCompleteOnboardingFlow.mock.calls.at(0)?.at(0)?.featuresMap;
        expect(featuresMap?.find((feature) => feature.id === CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED)?.enabled).toBe(false);
    });

    it('completes onboarding with HR on and marked as needing the Control plan when the user selects it', async () => {
        // Given a user on the interested features step
        renderInterestedFeaturesPage();
        await waitForBatchedUpdatesWithAct();

        // When they select HR, turn accounting off so Continue completes onboarding, and continue
        const hrCheckbox = screen.getByRole(CONST.ROLE.CHECKBOX, {name: TestHelper.translateLocal('workspace.common.hr')});
        fireEvent.press(hrCheckbox);
        expect(hrCheckbox).toBeChecked();
        const accountingCheckbox = screen.getByRole(CONST.ROLE.CHECKBOX, {name: TestHelper.translateLocal('workspace.moreFeatures.connections.title')});
        fireEvent.press(accountingCheckbox);
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        // Then HR is sent as on and flagged as needing an update, which is what makes a new workspace Control
        await waitFor(() => {
            expect(mockCompleteOnboardingFlow).toHaveBeenCalledTimes(1);
        });
        const featuresMap = mockCompleteOnboardingFlow.mock.calls.at(0)?.at(0)?.featuresMap;
        expect(featuresMap?.find((feature) => feature.id === CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED)).toEqual(expect.objectContaining({enabled: true, requiresUpdate: true}));
    });

    it('preserves the submission handler when search changes around the selected integration', async () => {
        // Given a selected integration and its compiled submission handler
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'xero'}));
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        const {onPress: submitAccounting}: Pick<ButtonProps, 'onPress'> = result.UNSAFE_getByType(ButtonDisabledWhenOffline).props;

        // When search changes to a different product but the selected integration remains pinned
        searchFor('QBO');
        await waitForBatchedUpdatesWithAct();

        // Then the footer can reuse its handler and still submits the selected answer
        expect(result.UNSAFE_getByType(ButtonDisabledWhenOffline).props.onPress).toBe(submitAccounting);
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'xero'})));
    });

    it('renders the Connections catalog in order with 28px icons and no tabs', async () => {
        // Given access to all accounting connection betas
        const result = renderAccountingPage();
        // When it renders
        await waitForBatchedUpdatesWithAct();
        // Then the catalog contains connections, waitlist choices, and the IES alias without a standalone Other option
        const radios = screen.getAllByRole(CONST.ROLE.RADIO);
        expect(radios).toHaveLength(19);
        expect(accountingOptions.filter((option) => !option.isComingSoon && option.connectionName).map((option) => option.connectionName)).toEqual(
            CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.filter((name) => name !== CONST.POLICY.CONNECTIONS.NAME.ODOO),
        );
        expect(
            accountingOptions
                .filter((option) => option.isComingSoon)
                .map((option) => option.name)
                .sort(),
        ).toEqual(['Acumatica', 'Exact Online', 'Odoo', 'Sage Accounting']);
        for (const [index, option] of accountingOptions.entries()) {
            expect(radios.at(index)).toHaveProp('accessibilityLabel', option.name);
        }
        expect(screen.queryByRole(CONST.ROLE.RADIO, {name: TestHelper.translateLocal('workspace.accounting.other')})).not.toBeOnTheScreen();
        for (const row of result.UNSAFE_getAllByType(AccountingOptionRow)) {
            expect(within(row).UNSAFE_queryAllByType(RadioButton)).toHaveLength(1);
        }
        expect(result.UNSAFE_getAllByType(Icon).filter((icon) => icon.props.width === 28 && icon.props.height === 28)).toHaveLength(19);
        expect(screen.queryAllByRole(CONST.ROLE.TAB)).toHaveLength(0);
    });

    it.each([false, true])('keeps search full width in landscape with narrow layout %s', async (shouldUseNarrowLayout) => {
        // Given the accounting layout on either screen size
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue({
            ...useResponsiveLayoutModule.default(),
            shouldUseNarrowLayout,
            isSmallScreenWidth: shouldUseNarrowLayout,
            onboardingIsMediumOrLargerScreenWidth: !shouldUseNarrowLayout,
            isInLandscapeMode: true,
        });
        const result = renderAccountingPage();

        // When the real compact search bar applies its shared defaults and local overrides
        await waitForBatchedUpdatesWithAct();
        const searchContainer = result
            .UNSAFE_getByType(BaseSearchBar)
            .findAll((node) => node.type === View)
            .at(0);
        const searchWrapper = result.UNSAFE_getByType(CompactSearchBar).parent;
        const {style: searchContainerStyle}: Pick<ViewProps, 'style'> = searchContainer?.props ?? {};
        const {style: searchWrapperStyle}: Pick<ViewProps, 'style'> = searchWrapper?.props ?? {};

        // Then the title has 24px below it and only the wrapper supplies the 12px gap before the list
        expect(screen.getByText(TestHelper.translateLocal('onboarding.accounting.title'))).toHaveStyle({marginBottom: 24});
        expect(StyleSheet.flatten(searchContainerStyle)).toMatchObject({marginBottom: 0, width: '100%', maxWidth: '100%'});
        expect(StyleSheet.flatten(searchWrapperStyle)).toMatchObject({marginBottom: 12});
        const {style: gridStyle}: Pick<ViewProps, 'style'> = result.UNSAFE_getAllByType(AccountingOptionRow).at(0)?.parent?.props ?? {};
        expect(StyleSheet.flatten(gridStyle)).toMatchObject({flexDirection: 'row', flexWrap: 'wrap', gap: 8});
        // All content that can exceed the keyboard-reduced viewport scrolls, while Back never collapses.
        const scrollView = result.UNSAFE_getByType(ScrollView);
        expect(within(scrollView).getByLabelText(TestHelper.translateLocal('common.search'))).toBeOnTheScreen();
        expect(within(scrollView).getByText(TestHelper.translateLocal('onboarding.accounting.title'))).toBeOnTheScreen();
        expect(result.UNSAFE_getByType(OnboardingHeader).props.shouldCollapseOnKeyboard).toBeFalsy();
    });

    it.each([false, true])('keeps 12px accounting card corners in normal, hover, and selected states with narrow layout %s', async (shouldUseNarrowLayout) => {
        // Given a visible accounting card on either screen size
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue({
            ...useResponsiveLayoutModule.default(),
            shouldUseNarrowLayout,
            isSmallScreenWidth: shouldUseNarrowLayout,
            onboardingIsMediumOrLargerScreenWidth: !shouldUseNarrowLayout,
        });
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        searchFor('Xero');
        const getCardView = () => {
            const card = result.UNSAFE_getByType(AccountingOptionRow).find((node) => node.type === PressableWithoutFeedback);
            const cardView = card.findAll((node) => node.type === View).at(0);
            if (!cardView) {
                throw new Error('Accounting card view is missing');
            }
            return cardView;
        };
        const getCardStyle = (): ViewStyle => {
            const {style}: Pick<ViewProps, 'style'> = getCardView().props;
            return StyleSheet.flatten(style) ?? {};
        };

        // When hovering the unselected card and then selecting it
        expect(getCardStyle()).toMatchObject({borderRadius: 12});
        const unselectedBackground = getCardStyle().backgroundColor;
        fireEvent(getCardView(), 'hoverIn');
        expect(getCardStyle()).toMatchObject({borderRadius: 12});
        expect(getCardStyle().backgroundColor).not.toBe(unselectedBackground);
        fireEvent(getCardView(), 'hoverOut');
        expect(getCardStyle().backgroundColor).toBe(unselectedBackground);
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Xero'}));
        await waitForBatchedUpdatesWithAct();
        const selectedStyle = getCardStyle();

        // Then selection and subsequent hover preserve both the corners and selected background
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Xero'})).toBeChecked();
        expect(selectedStyle).toMatchObject({borderRadius: 12});
        fireEvent(getCardView(), 'hoverIn');
        expect(getCardStyle()).toMatchObject({borderRadius: 12, backgroundColor: selectedStyle.backgroundColor});
    });

    it('filters by legacy aliases and restores all products with Clear', async () => {
        // Given the full catalog
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // When searching a product alias
        searchFor('financialforce');
        // Then only Certinia matches, and Clear restores the catalog
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(1);
        expect(screen.getByText('Certinia')).toBeOnTheScreen();
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.clear')));
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(19);
    });

    it('retains a confirmed custom name independently of search and navigation', async () => {
        // Given an unmatched search
        const firstVisit = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        searchFor('  Acme Books  ');
        expect(screen.getByText(TestHelper.translateLocal('onboarding.accounting.unsupportedTitle', 'Acme Books'))).toBeOnTheScreen();
        // When the name is confirmed and the user returns through interested features
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', 'Acme Books')));
        await waitForBatchedUpdatesWithAct();
        searchFor('');
        firstVisit.unmount();
        const features = renderInterestedFeaturesPage();
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();
        features.unmount();
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // Then remounting restores both the selection and the trimmed custom name
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Acme Books'})).toBeChecked();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: 'Acme Books'})));
    });

    it('requires an explicit selection rather than submitting an unconfirmed search', async () => {
        // Given an unanswered accounting step
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // When only whitespace is searched and Continue is pressed
        searchFor('   ');
        continueOnboarding();
        // Then validation prevents submission and whitespace does not hide the catalog
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(19);
        expect(screen.getByText(TestHelper.translateLocal('onboarding.errorSelection'))).toBeOnTheScreen();
        expect(mockCompleteOnboardingFlow).not.toHaveBeenCalled();
        searchFor('Unconfirmed Books');
        continueOnboarding();
        expect(mockCompleteOnboardingFlow).not.toHaveBeenCalled();
    });

    it('shows a long custom name in full on the confirm button and the selected row', async () => {
        // Given a custom software name too long to fit on one line
        const longName = 'Riverside Enterprise Accounting Suite Professional Edition for Growing Teams';
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // When it is searched and confirmed
        searchFor(longName);
        const confirmLabel = screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', longName));
        // Then the confirm button label is not limited to one line
        expect(confirmLabel).toHaveProp('numberOfLines', 0);
        fireEvent.press(confirmLabel);
        await waitForBatchedUpdatesWithAct();

        // And the selected row shows the full name without a line limit
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: longName})).toBeChecked();
        expect(screen.getByText(longName)).not.toHaveProp('numberOfLines');
    });

    it('does not leak a custom name after replacing it with a supported integration', async () => {
        // Given a custom answer
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Acme Books'}));
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // When the user selects QuickBooks Online instead
        fireEvent.press(screen.getByText('QuickBooks Online'));
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();
        // Then the previous name is absent from the payload
        await waitFor(() =>
            expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'quickbooksOnline', userReportedIntegrationName: undefined})),
        );
    });

    it('keeps the selected choice visible and submittable alongside an unsupported search', async () => {
        // Given Xero is selected before searching for unsupported software
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Xero'));
        await waitForBatchedUpdatesWithAct();

        // When searching for unsupported software without confirming a replacement
        searchFor('Wave');
        expect(screen.getByText(TestHelper.translateLocal('onboarding.accounting.unsupportedTitle', 'Wave'))).toBeOnTheScreen();
        // Then the current choice remains explicit and Continue still submits it
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Xero'})).toBeChecked();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('common.continue')})).toBeEnabled();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'xero'})));
    });

    it('submits an explicitly confirmed replacement instead of the pinned selection', async () => {
        // Given Xero remains selected while an unmatched search is shown
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Xero'));
        await waitForBatchedUpdatesWithAct();
        searchFor('Wave');

        // When the searched software is explicitly confirmed
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', 'Wave')));
        await waitForBatchedUpdatesWithAct();

        // Then the visible custom answer enables Continue and supplies the replacement payload
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Wave'})).toBeChecked();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('common.continue')})).toBeEnabled();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: 'Wave'})));
    });

    it.each([
        {integration: 'xero' as const, name: undefined, label: 'Xero'},
        {integration: 'other' as const, name: 'Acme Books', label: 'Acme Books'},
    ])('keeps $label selected while searching QBO and allows switching to the result', async ({integration, name, label}) => {
        // Given a saved connector or custom choice
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration, name}));
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // When searching for another product by alias
        searchFor('QBO');
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(2);
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: label})).toBeChecked();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'QuickBooks Online'})).not.toBeChecked();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('common.continue')})).toBeEnabled();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: integration, userReportedIntegrationName: name})));
        mockCompleteOnboardingFlow.mockClear();

        // Then selecting the search result replaces the pinned choice without duplicating rows
        fireEvent.press(screen.getByText('QuickBooks Online'));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('common.continue')})).toBeEnabled();
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(1);
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'quickbooksOnline'})));
    });

    it('keeps Continue enabled when the selected row matches a search alias', async () => {
        // Given QuickBooks Online is selected
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('QuickBooks Online'));
        await waitForBatchedUpdatesWithAct();

        // When searching its alias instead of the display name
        searchFor('  QBO  ');

        // Then the selected row remains visible and can still be submitted
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'QuickBooks Online'})).toBeChecked();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('common.continue')})).toBeEnabled();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'quickbooksOnline'})));
    });

    it.each(['Digits', 'DualEntry', 'Campfire', 'Dynamics 365 Business Central', 'Odoo', 'Exact Online', 'Sage Accounting', 'Acumatica'])(
        'submits %s using the existing Other contract',
        async (name) => {
            // Given a new catalog product without a canonical onboarding value
            renderAccountingPage();
            await waitForBatchedUpdatesWithAct();
            searchFor(name);
            const badge = screen.queryByText(TestHelper.translateLocal('onboarding.accounting.soon'));
            expect(!!badge).toBe(['Exact Online', 'Sage Accounting', 'Acumatica'].includes(name));
            // When it is selected and submitted
            fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name}));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByRole(CONST.ROLE.RADIO, {name})).toBeChecked();
            expect(mockCompleteOnboardingFlow).not.toHaveBeenCalled();
            continueOnboarding();
            // Then the name is forwarded without inventing a backend integration value
            await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: name})));
            const connectionName = accountingOptions.find((option) => option.name === name)?.connectionName;
            expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe(badge ? 'other' : connectionName);
            expect(mockCompleteOnboardingFlow.mock.calls.at(-1)?.at(0)?.waitlistConnectionName).toBe(
                connectionName && connectionName !== CONST.POLICY.CONNECTIONS.NAME.ODOO && isOnboardingAccountingWaitlist(connectionName) ? connectionName : undefined,
            );
        },
    );

    it.each([
        {beta: false, connected: false, comingSoon: true},
        {beta: true, connected: false, comingSoon: false},
        {beta: false, connected: true, comingSoon: false},
    ])('shows one Odoo choice with beta=$beta and connected=$connected', async ({beta, connected, comingSoon}) => {
        // Given Odoo may already be usable for this account or workspace, including a previously saved waitlist choice
        mockIsBetaEnabled.mockImplementation((name) => name === CONST.BETAS.ODOO && beta);
        await act(async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, 'odoo-policy');
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}odoo-policy`, {id: 'odoo-policy', connections: connected ? {odoo: {}} : {}});
            await Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Odoo', waitlistConnectionName: 'odoo'});
        });

        // When opening the shared catalog and submitting that choice
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getAllByRole(CONST.ROLE.RADIO, {name: 'Odoo'})).toHaveLength(1);
        const row = result.UNSAFE_getAllByType(AccountingOptionRow).find((candidate) => within(candidate).queryByText('Odoo'));
        if (!row) {
            throw new Error('Missing Odoo choice');
        }
        expect(!!within(row).queryByText(TestHelper.translateLocal('onboarding.accounting.soon'))).toBe(comingSoon);
        continueOnboarding();

        // Then only the unavailable connector opts into its waitlist, and an available one keeps Odoo as the selected connector
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({waitlistConnectionName: comingSoon ? 'odoo' : undefined})));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe(comingSoon ? 'other' : CONST.POLICY.CONNECTIONS.NAME.ODOO);
    });

    it('keeps a custom Odoo name as Other when the Odoo connector is available', async () => {
        // Given Odoo is available and a draft that only names Odoo, without an explicit waitlist choice
        mockIsBetaEnabled.mockImplementation((name) => name === CONST.BETAS.ODOO);
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Odoo'}));

        // When resuming and submitting that draft
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Odoo'})).toBeChecked();
        continueOnboarding();

        // Then the software name alone does not select the Odoo connector
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: 'Odoo'})));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe('other');
    });

    it('preserves explicit waitlist enrollment across remounts and clears it when choosing a connector', async () => {
        // Given a waitlist choice saved during an earlier visit
        const firstVisit = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Sage Accounting'}));
        await waitForBatchedUpdatesWithAct();
        firstVisit.unmount();
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({waitlistConnectionName: 'sageAccounting'})));

        // When the choice changes to a released connector
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Xero'}));
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();

        // Then the previous waitlist intent is not forwarded
        await waitFor(() =>
            expect(mockCompleteOnboardingFlow.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({userReportedIntegration: 'xero', waitlistConnectionName: undefined})),
        );
    });

    it.each([
        {connection: 'dualEntry', label: 'DualEntry', integration: 'other', name: 'DualEntry'},
        {connection: 'campfire', label: 'Campfire', integration: 'other', name: 'Campfire'},
        {connection: 'digits', label: 'Digits', integration: 'other', name: 'Digits'},
        {connection: 'zohoBooks', label: 'Zoho Books', integration: 'other', name: 'Zoho Books'},
        {connection: 'businessCentral', label: 'Dynamics 365 Business Central', integration: 'other', name: 'Dynamics 365 Business Central'},
        {connection: 'intuitEnterpriseSuite', label: 'Intuit Enterprise Suite', integration: 'intuitEnterpriseSuite', name: undefined},
    ])('restores saved $connection without a draft and preserves its API answer', async ({connection, label, integration, name}) => {
        // Given only the submitted client-side connector identity remains
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, connection));

        // When returning to accounting and continuing without making another selection
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: label})).toBeChecked();
        continueOnboarding();

        // Then connector identity is retained locally, but the backend still receives canonical integration/name values
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: integration, userReportedIntegrationName: name})));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe(connection);
    });

    it.each([
        {draft: {integration: 'other', name: 'DualEntry'}, label: 'DualEntry', expected: 'other'},
        {draft: {integration: 'other', name: 'Exact Online', waitlistConnectionName: 'exactOnline'}, label: 'Exact Online', expected: 'other'},
        {draft: {integration: 'xero', connectionName: 'xero'}, label: 'Xero', expected: 'xero'},
    ] as const)('lets the current $label draft override an older submitted connector', async ({draft, label, expected}) => {
        // Given an older connector selection and a newer canonical draft
        await act(async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, 'dualEntry');
            await Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, draft);
        });

        // When resuming the current draft
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: label})).toBeChecked();
        continueOnboarding();

        // Then neither stale connector identity nor name-based inference overrides it
        await waitFor(() =>
            expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(
                expect.objectContaining({userReportedIntegration: draft.integration, userReportedIntegrationName: 'name' in draft ? draft.name : undefined}),
            ),
        );
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe(expected);
    });

    it('discloses waitlist enrollment before Continue and removes the note for other choices', async () => {
        // Given no waitlist option is selected
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        const notice = TestHelper.translateLocal('onboarding.accounting.waitlistNotice');
        expect(screen.queryByText(notice)).not.toBeOnTheScreen();

        // When choosing a Coming soon option and searching without changing the choice
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Exact Online'}));
        await waitForBatchedUpdatesWithAct();
        searchFor('QBO');

        // Then the enrollment and Concierge notice is visible before any completion request
        expect(screen.getByText(notice)).toBeOnTheScreen();
        expect(mockCompleteOnboardingFlow).not.toHaveBeenCalled();
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'QuickBooks Online'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(notice)).not.toBeOnTheScreen();
        searchFor('MyCustomSoftware');
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', 'MyCustomSoftware')));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(notice)).not.toBeOnTheScreen();
    });

    it.each(['Odoo', 'Exact Online'])('does not enroll a saved custom name matching %s', async (name) => {
        // Given custom text without an explicit catalog selection
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name}));
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // When submitting the saved answer
        continueOnboarding();

        // Then matching a display name alone does not opt the user into a waitlist
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegrationName: name, waitlistConnectionName: undefined})));
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.accounting.waitlistNotice'))).not.toBeOnTheScreen();
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe('other');
    });

    it.each([
        {label: 'DualEntry', connection: 'dualEntry', integration: 'other', name: 'DualEntry'},
        {label: 'Intuit Enterprise Suite', connection: 'intuitEnterpriseSuite', integration: 'intuitEnterpriseSuite', name: undefined},
    ])('retains $label catalog identity across remounts without changing API reporting', async ({label, connection, integration, name}) => {
        // Given an explicit catalog selection that has not yet been submitted
        const firstVisit = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: label}));
        await waitForBatchedUpdatesWithAct();
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBeUndefined();
        firstVisit.unmount();

        // When revisiting the step and continuing
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();

        // Then Home gets the durable connector identity while the backend receives its unchanged canonical answer
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: integration, userReportedIntegrationName: name})));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe(connection);
        searchFor('NewCustomSoftware');
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', 'NewCustomSoftware')));
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow.mock.calls.at(-1)?.at(0)?.userReportedIntegrationName).toBe('NewCustomSoftware'));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe('other');
    });

    it.each(['Sage Accounting', 'Acumatica', 'Exact Online'])('keeps an 8px badge gap and updates the Soon radio when %s is picked', async (name) => {
        // Given an unselected waitlist option with a badge and a visible radio
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        const row = result.UNSAFE_getAllByType(AccountingOptionRow).find((candidate) => within(candidate).queryByText(name));
        if (!row) {
            throw new Error(`Missing Soon row for ${name}`);
        }
        expect(within(row).getByText(TestHelper.translateLocal('onboarding.accounting.soon'))).toBeOnTheScreen();
        const badge = within(row).UNSAFE_getByType(Badge);
        const {style: badgeWrapperStyle}: Pick<ViewProps, 'style'> = within(badge).UNSAFE_getAllByType(View).at(0)?.props ?? {};
        expect(StyleSheet.flatten(badgeWrapperStyle)).toMatchObject({marginRight: 8});
        expect(screen.getAllByRole(CONST.ROLE.RADIO, {name})).toHaveLength(1);
        expect(within(row).UNSAFE_getByType(RadioButton).props.isChecked).toBe(false);

        // When the user picks the row, then another connector, then the radio itself
        fireEvent.press(screen.getByText(name));
        await waitForBatchedUpdatesWithAct();
        expect(within(row).UNSAFE_getByType(RadioButton).props.isChecked).toBe(true);
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Xero'}));
        await waitForBatchedUpdatesWithAct();
        expect(within(row).UNSAFE_getByType(RadioButton).props.isChecked).toBe(false);
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name}));
        await waitForBatchedUpdatesWithAct();

        // Then the visible radio reflects the single selected choice without submitting onboarding
        expect(within(row).UNSAFE_getByType(RadioButton).props.isChecked).toBe(true);
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Xero'})).not.toBeChecked();
        expect(mockCompleteOnboardingFlow).not.toHaveBeenCalled();
    });

    it('selects a Soon radio with Space without scrolling the page', async () => {
        // Given a Soon option with the same visible radio control as released connectors
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        const preventDefault = jest.fn();

        // When the focused radio receives Space
        fireEvent(screen.getByRole(CONST.ROLE.RADIO, {name: 'Exact Online'}), 'keyDown', {nativeEvent: {code: 'Space'}, preventDefault});
        await waitForBatchedUpdatesWithAct();

        // Then selection remains keyboard-accessible and the browser does not scroll
        expect(preventDefault).toHaveBeenCalledTimes(1);
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'Exact Online'})).toBeChecked();
    });

    it.each<[OnboardingAccounting, string]>([
        ['sap', 'SAP'],
        ['oracle', 'Oracle'],
        ['microsoftDynamics', 'Microsoft Dynamics'],
        ['financialforce', 'Certinia'],
    ])('preserves the saved %s value with the current product label', async (integration, label) => {
        // Given a previously saved integration
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, integration));
        // When resuming the step
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // Then the selection and canonical payload remain compatible
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: label})).toBeChecked();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: integration, userReportedIntegrationName: undefined})));
    });

    it.each<[string, () => Promise<void>]>([
        ['Tally', () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Tally'})],
        ['SAP', () => Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, 'sap')],
    ])('lists the saved %s answer first, before every product', async (label, saveAnswer) => {
        // Given an answer saved as custom software or a legacy product that is no longer listed
        await act(saveAnswer);

        // When returning to the accounting step
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // Then the selected row is the first option, so it is visible without scrolling
        const radios = screen.getAllByRole(CONST.ROLE.RADIO);
        expect(radios.at(0)).toHaveAccessibleName(label);
        expect(radios.at(0)).toBeChecked();
    });

    it.each(['DATEV', 'Lensing.ai', 'Workday', 'Sage 50', 'SAP S/4HANA', 'Oracle Fusion Cloud', 'Other'])('offers %s only through unmatched-search confirmation', async (name) => {
        // Given a fresh accounting step without a saved legacy answer
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByRole(CONST.ROLE.RADIO, {name})).not.toBeOnTheScreen();
        // When searching for unsupported software
        searchFor(name);
        // Then the unsupported empty state requires confirmation before saving the name
        expect(screen.queryAllByRole(CONST.ROLE.RADIO)).toHaveLength(0);
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', name)));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name})).toBeChecked();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: name})));
    });

    it('lists beta-gated connectors as Soon interest-only choices when their betas are off', async () => {
        // Given an account without the Business Central, COUNT or FreshBooks betas
        mockIsBetaEnabled.mockReturnValue(false);
        // When opening accounting onboarding
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // Then every catalog choice stays listed, and only the unavailable ones are marked Soon
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(accountingOptions.length);
        const isSoon = (name: string) => {
            const row = result.UNSAFE_getAllByType(AccountingOptionRow).find((candidate) => within(candidate).queryByText(name));
            return !!row && !!within(row).queryByText(TestHelper.translateLocal('onboarding.accounting.soon'));
        };
        expect(isSoon('Dynamics 365 Business Central')).toBe(true);
        expect(isSoon('COUNT')).toBe(true);
        expect(isSoon('FreshBooks')).toBe(true);
        expect(isSoon('Digits')).toBe(false);
        expect(screen.getAllByText(TestHelper.translateLocal('onboarding.accounting.soon'))).toHaveLength(7);

        // When Business Central is picked and submitted
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Dynamics 365 Business Central'}));
        await waitForBatchedUpdatesWithAct();
        continueOnboarding();

        // Then it is reported as Other interest, without a waitlist signup or a connector to set up
        await waitFor(() =>
            expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(
                expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: 'Dynamics 365 Business Central', waitlistConnectionName: undefined}),
            ),
        );
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.accounting.waitlistNotice'))).not.toBeOnTheScreen();
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe('other');
    });

    it.each([
        {beta: CONST.BETAS.BUSINESS_CENTRAL, label: 'Dynamics 365 Business Central', connector: CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL},
        {beta: CONST.BETAS.COUNT, label: 'COUNT', connector: CONST.POLICY.CONNECTIONS.NAME.COUNT},
    ])('sets up $label when it was picked as Soon and its beta is enabled before Continue', async ({beta, label, connector}) => {
        // Given the connector picked as Soon while its beta was off
        mockIsBetaEnabled.mockReturnValue(false);
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: label}));
        await waitForBatchedUpdatesWithAct();
        result.unmount();

        // When the beta is enabled and the user resumes the step and continues
        mockIsBetaEnabled.mockImplementation((name) => name === beta);
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: label})).toBeChecked();
        continueOnboarding();

        // Then the connector is kept, so Getting Started offers its Connect step
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: label})));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe(connector);
    });

    it.each([
        {betas: [], connected: undefined, digits: true, businessCentral: false},
        {betas: [CONST.BETAS.BUSINESS_CENTRAL], connected: undefined, digits: true, businessCentral: true},
        {betas: [], connected: CONST.POLICY.CONNECTIONS.NAME.DIGITS, digits: true, businessCentral: false},
        {betas: [], connected: CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, digits: true, businessCentral: true},
        {betas: [CONST.BETAS.ODOO, CONST.BETAS.EXACT_ONLINE, CONST.BETAS.SAGE_ACCOUNTING], connected: undefined, digits: true, businessCentral: false},
        {betas: [CONST.BETAS.COUNT], connected: undefined, digits: true, businessCentral: false},
    ])('matches every Connections listing and badge, and lists the rest as Soon, with betas $betas and connection $connected', async ({betas, connected, digits, businessCentral}) => {
        // Given both surfaces use the same workspace and beta enrollment, without any saved custom onboarding answer
        mockIsBetaEnabled.mockImplementation((beta) => betas.some((enabledBeta) => enabledBeta === beta));
        const policy = createMock<Policy>({id: 'parity-policy', type: CONST.POLICY.TYPE.CORPORATE, connections: connected ? {[connected]: {}} : {}});
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, policy.id);
        });

        // When real Connections listings and cards render, including any already-connected integration
        const hook = renderHook(() => useAccountingConnectionListings(policy), {wrapper: ConnectionsTestWrapper});
        await waitForBatchedUpdatesWithAct();
        const listings = hook.result.current;
        const connections = render(
            <ConnectionsGrid
                listings={listings}
                policyID={policy.id}
            />,
            {wrapper: ConnectionsTestWrapper},
        );
        await waitForBatchedUpdatesWithAct();
        const cards = [
            ...connections.UNSAFE_getAllByType(ConnectionCard),
            ...connections.UNSAFE_getAllByType(IntegrationWaitlistCard),
            ...connections.UNSAFE_getAllByType(AccountingIntegrationWaitlistCard),
        ];
        const comingSoon = TestHelper.translateLocal('workspace.accounting.integrationWaitlist.comingSoon');
        const expectedChoices = listings.map((listing) => {
            const title = listing.title;
            if (!title) {
                throw new Error(`Missing accounting listing title for ${listing.key}`);
            }
            const card = cards.find((candidate) => within(candidate).queryByText(title));
            if (!card) {
                throw new Error(`Missing Connections card for ${title}`);
            }
            return {title, isComingSoon: !!within(card).queryByText(comingSoon)};
        });
        expect(listings.some((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.DIGITS)).toBe(digits);
        expect(listings.some((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL)).toBe(businessCentral);
        connections.unmount();
        hook.unmount();

        const onboarding = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // Then every listing has the same availability, while onboarding uses its own shorter badge label
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(accountingOptions.length);
        const rows = onboarding.UNSAFE_getAllByType(AccountingOptionRow);
        for (const choice of expectedChoices) {
            expect(screen.getByRole(CONST.ROLE.RADIO, {name: choice.title})).toBeOnTheScreen();
            const row = rows.find((candidate) => within(candidate).queryByText(choice.title));
            if (!row) {
                throw new Error(`Missing onboarding row for ${choice.title}`);
            }
            expect(!!within(row).queryByText(TestHelper.translateLocal('onboarding.accounting.soon'))).toBe(choice.isComingSoon);
            expect(within(row).queryByText(comingSoon)).not.toBeOnTheScreen();
        }
        // And choices Connections hides because of their beta are still listed in onboarding, marked Soon
        for (const option of accountingOptions.filter((candidate) => !expectedChoices.some((choice) => choice.title === candidate.name))) {
            const row = rows.find((candidate) => within(candidate).queryByText(option.name));
            expect(!!row && !!within(row).queryByText(TestHelper.translateLocal('onboarding.accounting.soon'))).toBe(true);
        }
    });

    it('restores a confirmed custom name matching the translated Other label without adding an editor', async () => {
        // Given an earlier custom answer whose name happens to be Other
        const label = TestHelper.translateLocal('workspace.accounting.other');
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: label}));

        // When the user resumes accounting
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        const choices = screen.getAllByRole(CONST.ROLE.RADIO, {name: label});

        // Then only the restored custom answer appears, without a standalone Other editor
        expect(choices).toHaveLength(1);
        expect(choices.at(0)).toBeChecked();
        expect(screen.queryByLabelText(TestHelper.translateLocal('onboarding.accounting.otherAccountingSoftware'))).not.toBeOnTheScreen();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: label})));
    });

    it('replaces a custom answer with a named interest-only product', async () => {
        // Given a saved custom answer
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Private Books'}));
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();

        // When selecting a product using the same backend Other contract
        fireEvent.press(screen.getByRole(CONST.ROLE.RADIO, {name: 'Odoo'}));
        await waitForBatchedUpdatesWithAct();

        // Then only that product is selected and the previous free-text answer is not submitted
        expect(screen.queryByRole(CONST.ROLE.RADIO, {name: 'Private Books'})).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(TestHelper.translateLocal('onboarding.accounting.otherAccountingSoftware'))).not.toBeOnTheScreen();
        continueOnboarding();
        await waitFor(() => expect(mockCompleteOnboardingFlow).toHaveBeenCalledWith(expect.objectContaining({userReportedIntegration: 'other', userReportedIntegrationName: 'Odoo'})));
    });

    it.each([themes.light, themes.dark])('uses a white plug on a grey circle for custom software in theme $text', async (theme) => {
        // Given a custom software name and the selected theme
        const themeSpy = jest.spyOn(useThemeModule, 'default').mockReturnValue(theme);
        await act(async () => Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, {integration: 'other', name: 'Acme Books'}));
        const result = renderAccountingPage();

        // When both custom and branded rows render
        await waitForBatchedUpdatesWithAct();
        const rows = result.UNSAFE_getAllByType(AccountingOptionRow);
        const customRow = rows.find((row) => {
            const {option}: {option?: AccountingOption} = row.props;
            return option?.name === 'Acme Books';
        });
        const brandedRow = rows.find((row) => {
            const {option}: {option?: AccountingOption} = row.props;
            return option?.name === 'Xero';
        });
        if (!customRow || !brandedRow) {
            throw new Error('Missing accounting icon rows');
        }

        // Then the mock's neutral plug replaces the building while branded icons and bold text are preserved
        expect(within(customRow).UNSAFE_getByType(AccountingSoftwareIcon)).toBeDefined();
        expect(within(customRow).UNSAFE_getAllByType(Icon).at(0)?.props.fill).toBe(theme.white);
        expect(StyleSheet.flatten(screen.getByText('Acme Books').props.style)).toMatchObject(FontUtils.fontFamily.platform.EXP_NEUE_BOLD);
        expect(within(brandedRow).UNSAFE_getAllByType(Icon).at(0)?.props.fill).toBeUndefined();
        themeSpy.mockRestore();
    });

    it('keeps the Computer illustration for unsupported search and the plug only on the confirmed row', async () => {
        // Given a fresh accounting step
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // When searching unsupported software
        searchFor('MyCustomSoftware');
        // Then the design's full-size computer remains separate from selected-row artwork
        expect(result.UNSAFE_queryAllByType(AccountingSoftwareIcon)).toHaveLength(0);
        const illustration = result.UNSAFE_getAllByType(Icon).find((icon) => icon.props.width === 168 && icon.props.height === 112);
        expect(illustration).toBeDefined();
        expect(illustration?.props.src).toBeDefined();
        const confirmSoftware = screen.getByText(TestHelper.translateLocal('onboarding.accounting.confirmSoftware', 'MyCustomSoftware'));
        fireEvent.press(confirmSoftware);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.RADIO, {name: 'MyCustomSoftware'})).toBeChecked();
        expect(result.UNSAFE_getAllByType(AccountingSoftwareIcon)).toHaveLength(1);
        result.unmount();
    });

    it.each([
        {narrow: false, insideFooter: false},
        {narrow: true, insideFooter: false},
        {narrow: false, insideFooter: true},
        {narrow: true, insideFooter: true},
    ])('centers unsupported search in remaining space with narrow=$narrow and scrolling footer=$insideFooter', async ({narrow, insideFooter}) => {
        // Given either a full-height screen or the reduced viewport where Continue scrolls with the content
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue({
            ...useResponsiveLayoutModule.default(),
            shouldUseNarrowLayout: narrow,
            isSmallScreenWidth: narrow,
            onboardingIsMediumOrLargerScreenWidth: !narrow,
        });
        const footerSpy = jest.spyOn(useShouldFooterBeInsideListModule, 'default').mockReturnValue(insideFooter);
        const result = renderAccountingPage();
        try {
            await waitForBatchedUpdatesWithAct();
            // When search has no matching software
            searchFor('MyCustomSoftware');
            const title = TestHelper.translateLocal('onboarding.accounting.unsupportedTitle', 'MyCustomSoftware');
            const scrollView = result.UNSAFE_getByType(ScrollView);
            const {children}: Pick<ScrollViewProps, 'children'> = scrollView.props;
            const content = React.Children.toArray(children).at(0);
            if (!React.isValidElement<ViewProps>(content)) {
                throw new Error('Missing accounting scroll content');
            }

            // Then both layout levels can absorb spare height, while intrinsic content can still overflow and scroll
            expect(StyleSheet.flatten(content.props.style)).toMatchObject({flexGrow: 1});
            const emptyState = result.UNSAFE_getAllByType(View).find((view) => {
                const {style}: Pick<ViewProps, 'style'> = view.props;
                return StyleSheet.flatten(style)?.justifyContent === 'center' && !!within(view).queryByText(title);
            });
            expect(emptyState).toBeDefined();
            const {style: emptyStateStyle}: Pick<ViewProps, 'style'> = emptyState?.props ?? {};
            const emptyStyle = StyleSheet.flatten(emptyStateStyle);
            expect(emptyStyle).toMatchObject({flexGrow: 1, alignItems: 'center', justifyContent: 'center'});
            expect(emptyStyle).not.toHaveProperty('height');
            expect(emptyStyle).not.toHaveProperty('position', 'absolute');
            expect(!!within(scrollView).queryByText(TestHelper.translateLocal('common.continue'))).toBe(insideFooter);
            searchFor('Xero');
            const {children: matchedChildren}: Pick<ScrollViewProps, 'children'> = result.UNSAFE_getByType(ScrollView).props;
            const matchedBody = React.Children.toArray(matchedChildren).at(0);
            if (!React.isValidElement<ViewProps>(matchedBody)) {
                throw new Error('Missing matched accounting content');
            }
            expect(StyleSheet.flatten(matchedBody.props.style)?.flexGrow).not.toBe(1);
        } finally {
            result.unmount();
            footerSpy.mockRestore();
        }
    });

    it('preserves mobile Safari viewport handling', async () => {
        // Given a mobile Safari browser
        isMobileSafari.mockReturnValue(true);
        // When accounting renders
        const result = renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // Then native viewport adjustments do not fight Safari scrolling
        expect(result.UNSAFE_getByType(ScreenWrapper).props.shouldEnableMaxHeight).toBe(false);
        expect(result.UNSAFE_getByType(ScreenWrapper).props.shouldAvoidScrollOnVirtualViewport).toBe(false);
    });

    it('returns to interested features from accounting', async () => {
        // Given the accounting step
        renderAccountingPage();
        await waitForBatchedUpdatesWithAct();
        // When Back is pressed
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));
        // Then the previous onboarding step is used
        expect(goBack).toHaveBeenCalledWith(ROUTES.ONBOARDING_INTERESTED_FEATURES.getRoute());
    });
});
