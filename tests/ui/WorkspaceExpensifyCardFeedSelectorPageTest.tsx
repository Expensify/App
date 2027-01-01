import {act, render, screen, userEvent} from '@testing-library/react-native';

import type {ButtonProps} from '@components/Button/types';
import type {ModalStateChangePayload} from '@components/Modal/Global/ModalContext';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {ListItem} from '@components/SelectionList/types';

import useExpensifyCardFeedsForFeedSelector from '@hooks/useExpensifyCardFeedsForFeedSelector';
import useOnyx from '@hooks/useOnyx';

import {clearIssueNewCardFlow, updateSelectedExpensifyCardFeed} from '@libs/actions/Card';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import Navigation from '@navigation/Navigation';

import WorkspaceExpensifyCardFeedSelectorPage from '@pages/workspace/expensifyCard/WorkspaceExpensifyCardFeedSelectorPage';

import {linkCardFeedToPolicy} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type ReactNative from 'react-native';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = 'policy123';
const OTHER_POLICY_ID = 'POLICY456';
const OTHER_FUND_ID = 2;
const OTHER_WORKSPACE_NAME = 'Other workspace';
const WORK_EMAIL = 'member@example.com';
const mockShowConfirmModal = jest.fn();

jest.mock('@components/BlockingViews/BlockingView', () => {
    const {Text, View} = jest.requireActual<typeof ReactNative>('react-native');
    return ({title, subtitle}: {title: string; subtitle: string}) => (
        <View>
            <Text>{title}</Text>
            <Text>{subtitle}</Text>
        </View>
    );
});
jest.mock('@components/Button', () => {
    const {Pressable, Text} = jest.requireActual<typeof ReactNative>('react-native');
    return Object.assign(
        ({children, isDisabled, onPress}: ButtonProps) => (
            <Pressable
                accessibilityRole="button"
                accessibilityState={{disabled: isDisabled}}
                disabled={isDisabled}
                onPress={onPress}
            >
                {children}
            </Pressable>
        ),
        {Text},
    );
});
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessActions: () => ({}),
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
}));
jest.mock(
    '@components/FixedFooter',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/Icon', () => () => null);
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountActions: () => ({}),
    useLockedAccountState: () => ({isAccountLocked: false}),
}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({item, onSelectRow}: {item: ListItem; onSelectRow: (item: ListItem) => void}) => <Text onPress={() => onSelectRow(item)}>{item.text}</Text>;
});
jest.mock('@hooks/useCanEnrollNewExpensifyCardProgram', () => ({
    __esModule: true,
    default: () => ({canEnrollNewCardProgram: false}),
}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal, closeModalByID: jest.fn()}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({login: 'member@example.com'}),
}));
jest.mock('@hooks/useDefaultFundID', () => ({
    __esModule: true,
    default: () => 1,
}));
jest.mock('@hooks/useExpensifyCardFeedsForFeedSelector', () => ({
    __esModule: true,
    default: jest.fn(() => ({allFeeds: [], primaryFeeds: [], otherFeeds: []})),
}));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({Plus: 'Plus'}),
    useMemoizedLazyIllustrations: () => ({
        ExpensifyCardImage: 'ExpensifyCardImage',
        Telescope: 'Telescope',
    }),
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn(() => [undefined]),
}));
jest.mock('@hooks/usePolicy', () => ({
    __esModule: true,
    default: () => ({id: POLICY_ID}),
}));
jest.mock('@hooks/usePrimaryContactMethod', () => ({
    __esModule: true,
    default: () => WORK_EMAIL,
}));
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({flex1: {flex: 1}}),
}));
jest.mock('@libs/actions/Card', () => ({
    clearIssueNewCardFlow: jest.fn(),
    clearIssueNewCardFormData: jest.fn(),
    updateSelectedExpensifyCardFeed: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    canEditWorkspaceSettings: () => false,
    canMemberWrite: () => true,
}));
jest.mock('@navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn(), navigate: jest.fn()},
}));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@selectors/Account', () => ({isUserValidatedSelector: jest.fn()}));
jest.mock('@userActions/CompanyCards', () => ({
    linkCardFeedToPolicy: jest.fn(),
}));

type FeedSelectorScreenProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_SELECT_FEED>;
const route: FeedSelectorScreenProps['route'] = {
    key: 'workspace-expensify-card-select-feed',
    name: SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_SELECT_FEED,
    params: {policyID: POLICY_ID},
};
const navigation = createMock<FeedSelectorScreenProps['navigation']>({
    addListener: jest.fn(() => jest.fn()),
    isFocused: () => true,
});

const renderPage = () =>
    render(
        <WorkspaceExpensifyCardFeedSelectorPage
            route={route}
            navigation={navigation}
        />,
    );

describe('WorkspaceExpensifyCardFeedSelectorPage', () => {
    it('shows an empty state when no feeds or actions are available', () => {
        // Given no eligible feeds or setup permissions
        // When the picker opens
        renderPage();

        // Then the empty state explains why there is nothing to select
        expect(screen.getByText('workspace.expensifyCard.noCardFeedsAvailable')).toBeOnTheScreen();
        expect(screen.getByText('workspace.expensifyCard.noCardFeedsAvailableDescription')).toBeOnTheScreen();
    });

    it('links the selected feed only after confirmation and allows retrying after cancel', async () => {
        // Given an admin can add a feed from another workspace
        const otherFeed = {settingsKey: `settings_${OTHER_FUND_ID}`, fundID: OTHER_FUND_ID, settings: {[CONST.COUNTRY.US]: {linkedPolicyIDs: [OTHER_POLICY_ID]}}};
        jest.mocked(useExpensifyCardFeedsForFeedSelector).mockReturnValue({allFeeds: [otherFeed], primaryFeeds: [], otherFeeds: [otherFeed]});
        const onyxValues: Record<string, Record<string, unknown> | boolean | undefined> = {
            [ONYXKEYS.ACCOUNT]: true,
            [ONYXKEYS.LOGINS]: {[WORK_EMAIL]: {validatedDate: '2026-01-01'}},
            [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}${OTHER_POLICY_ID}`]: {name: OTHER_WORKSPACE_NAME}},
        };
        jest.mocked(useOnyx).mockImplementation((key) => [onyxValues[key], {status: 'loaded'}]);
        const linkRequest = Promise.withResolvers<unknown>();
        jest.mocked(linkCardFeedToPolicy).mockReturnValue(linkRequest.promise);
        const confirmation = Promise.withResolvers<ModalStateChangePayload>();
        mockShowConfirmModal.mockReturnValueOnce(confirmation.promise).mockResolvedValueOnce({action: ModalActions.CONFIRM});
        const user = userEvent.setup();
        renderPage();

        // When the admin selects the feed and saves
        await user.press(screen.getByText(OTHER_WORKSPACE_NAME));
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        const saveButton = screen.getByRole('button', {name: 'common.save'});
        await user.press(saveButton);
        await user.press(saveButton);

        // Then only one warning opens and the feed stays unlinked
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workspace.expensifyCard.addCardFeed',
                prompt: 'workspace.expensifyCard.shareCardFeedPrompt',
                confirmText: 'common.confirm',
                cancelText: 'common.cancel',
                shouldEnableConfirmShortcut: false,
            }),
        );
        expect(linkCardFeedToPolicy).not.toHaveBeenCalled();

        // When the admin cancels, then the same selection can be saved again
        await act(async () => {
            confirmation.resolve({action: ModalActions.CLOSE});
        });
        expect(linkCardFeedToPolicy).not.toHaveBeenCalled();
        expect(clearIssueNewCardFlow).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(saveButton).toBeEnabled();

        // When the admin saves again and confirms the warning
        await user.press(saveButton);

        // Then Save is disabled until the selected feed is linked
        expect(saveButton).toBeDisabled();
        expect(linkCardFeedToPolicy).toHaveBeenCalledTimes(1);
        expect(linkCardFeedToPolicy).toHaveBeenCalledWith(OTHER_FUND_ID, POLICY_ID, CONST.COMPANY_CARD.LINK_FEED_TYPE.EXPENSIFY_CARD);
        await act(async () => {
            linkRequest.resolve(undefined);
        });
        expect(updateSelectedExpensifyCardFeed).toHaveBeenCalledWith(OTHER_FUND_ID, POLICY_ID);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
});
