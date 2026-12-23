// Covers locked-account checks at the domain admin invitation entry point and submission.
import {fireEvent, render} from '@testing-library/react-native';

import {useLockedAccountState} from '@components/LockedAccountModalProvider';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {DomainSplitNavigatorParamList, SettingsNavigatorParamList} from '@navigation/types';

import DomainAddAdminPage from '@pages/domain/Admins/DomainAddAdminPage';
import DomainAdminsPage from '@pages/domain/Admins/DomainAdminsPage';

import {addAdminToDomain, approveDomainAdminshipRequest, declineDomainAdminshipRequest} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {PropsWithChildren} from 'react';
import type {PressableProps, TextProps} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const DOMAIN_ACCOUNT_ID = 100;
const ADMIN_ACCOUNT_ID = 200;
const INVITEE_ACCOUNT_ID = 300;
const INVITEE_LOGIN = 'invitee@example.com';
const REQUESTER_ACCOUNT_ID = 400;
const REQUESTER_LOGIN = 'requester@example.com';
const ADMIN_PERMISSION_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0` as const;
const mockShowLockedAccountModal = jest.fn();

jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: jest.fn(() => ({isAccountLocked: false})),
    useLockedAccountActions: () => ({showLockedAccountModal: mockShowLockedAccountModal}),
}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key, formatPhoneNumber: (phone: string) => phone})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useDomainDocumentTitle', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: ADMIN_ACCOUNT_ID})}));
jest.mock('@hooks/usePersonalDetails', () => ({
    useAllPersonalDetails: () => [{[REQUESTER_ACCOUNT_ID]: {accountID: REQUESTER_ACCOUNT_ID, login: REQUESTER_LOGIN}}],
    usePersonalDetailsByIDs: () => [[]],
}));
jest.mock('@hooks/usePressLoading', () => ({__esModule: true, default: () => ({isLoading: false, startWithLoading: (action: () => void) => action()})}));
jest.mock('@hooks/usePersonalDetailSearchSelector', () => ({
    __esModule: true,
    default: () => ({
        searchTerm: '',
        debouncedSearchTerm: '',
        selectedOptions: [{accountID: INVITEE_ACCOUNT_ID, login: INVITEE_LOGIN}],
        availableOptions: {selectedOptions: [], personalDetails: []},
        areOptionsInitialized: false,
    }),
}));
jest.mock('@libs/actions/Report', () => ({searchUserInServer: jest.fn()}));
jest.mock('@userActions/Domain', () => ({addAdminToDomain: jest.fn(), approveDomainAdminshipRequest: jest.fn(), declineDomainAdminshipRequest: jest.fn()}));
jest.mock('@navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn(), goBack: jest.fn(), dismissModal: jest.fn()}}));
jest.mock('@pages/domain/DomainNotFoundPageWrapper', () => ({__esModule: true, default: ({children}: PropsWithChildren) => children}));
jest.mock('@components/ScreenWrapper', () => ({__esModule: true, default: ({children}: PropsWithChildren) => children}));
jest.mock('@components/Header/composed/HeaderCentralPane', () => ({__esModule: true, default: ({children}: PropsWithChildren) => children}));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Tables/DomainAdminsTable', () => {
    const {Pressable, Text, View} = jest.requireActual<{Pressable: React.ComponentType<PressableProps>; Text: React.ComponentType<TextProps>; View: React.ComponentType<PropsWithChildren>}>(
        'react-native',
    );
    return {
        __esModule: true,
        default: ({requests}: {requests: Array<{keyForList: string; approve: () => void; deny: () => void}>}) => (
            <View>
                {requests.map((request) => (
                    <View key={request.keyForList}>
                        <Pressable
                            accessibilityRole="button"
                            onPress={request.approve}
                        >
                            <Text>Approve</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            onPress={request.deny}
                        >
                            <Text>Deny</Text>
                        </Pressable>
                    </View>
                ))}
            </View>
        ),
    };
});
jest.mock('@components/SelectionList/ListItem/SingleSelectWithAvatarListItem', () => ({__esModule: true, default: () => null}));
jest.mock('@components/SelectionList/SelectionListWithSections', () => ({__esModule: true, default: ({footerContent}: {footerContent: React.ReactNode}) => footerContent}));
jest.mock('@components/FormAlertWithSubmitButton', () => {
    const {Pressable, Text} = jest.requireActual<{Pressable: React.ComponentType<PressableProps>; Text: React.ComponentType<TextProps>}>('react-native');
    return {
        __esModule: true,
        default: ({onSubmit, buttonText}: {onSubmit: () => void; buttonText: string}) => (
            <Pressable
                accessibilityRole="button"
                onPress={onSubmit}
            >
                <Text>{buttonText}</Text>
            </Pressable>
        ),
    };
});
jest.mock('@components/Button', () => {
    const {Pressable, Text} = jest.requireActual<{Pressable: React.ComponentType<PressableProps>; Text: React.ComponentType<TextProps>}>('react-native');
    return {
        __esModule: true,
        default: Object.assign(
            ({children, onPress}: PropsWithChildren<Pick<PressableProps, 'onPress'>>) => (
                <Pressable
                    accessibilityRole="button"
                    onPress={onPress}
                >
                    {children}
                </Pressable>
            ),
            {Icon: () => null, Text},
        ),
    };
});

const adminsPageProps = createMock<PlatformStackScreenProps<DomainSplitNavigatorParamList, typeof SCREENS.DOMAIN.ADMINS>>({
    route: {key: 'domain-admins', name: SCREENS.DOMAIN.ADMINS, params: {domainAccountID: DOMAIN_ACCOUNT_ID}},
});
const addAdminPageProps = createMock<PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.ADD_ADMIN>>({
    route: {key: 'domain-add-admin', name: SCREENS.DOMAIN.ADD_ADMIN, params: {domainAccountID: DOMAIN_ACCOUNT_ID}},
});

describe('Domain admin invitations for locked accounts', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, {
            email: '+@example.com',
            [ADMIN_PERMISSION_KEY]: ADMIN_ACCOUNT_ID,
            // eslint-disable-next-line @typescript-eslint/naming-convention -- The server sends this Onyx key in snake_case.
            domain_adminRequesters: {[REQUESTER_ACCOUNT_ID]: 'read'},
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it.each([true, false])('checks the current admin lock state (%s) before opening Add admin', async (isAccountLocked) => {
        // Given a domain admin whose account may be locked
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked});
        const screen = render(<DomainAdminsPage {...adminsPageProps} />);
        await screen.findByText('domain.admins.addAdmin');

        // When they press Add admin
        fireEvent.press(screen.getByText('domain.admins.addAdmin'));

        // Then locked admins get an explanation, while unlocked admins can proceed
        if (isAccountLocked) {
            expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).not.toHaveBeenCalled();
        } else {
            expect(mockShowLockedAccountModal).not.toHaveBeenCalled();
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.DOMAIN_ADD_ADMIN.getRoute(DOMAIN_ACCOUNT_ID));
        }
    });

    it('blocks a locked admin on the invite page without consuming the invitation', async () => {
        // Given a locked admin with a selected invitee, including when the page is opened directly
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: true});
        const screen = render(<DomainAddAdminPage {...addAdminPageProps} />);
        await waitForBatchedUpdatesWithAct();

        // When they submit the invitation
        fireEvent.press(screen.getByText('common.invite'));

        // Then no invite or dismissal occurs, and the admin sees the lock explanation
        expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
        expect(addAdminToDomain).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).not.toHaveBeenCalled();

        // When the account becomes unlocked and they retry on the same page
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: false});
        screen.rerender(<DomainAddAdminPage {...addAdminPageProps} />);
        fireEvent.press(screen.getByText('common.invite'));

        // Then the invitation still works because the blocked attempt did not mark it as submitted
        expect(addAdminToDomain).toHaveBeenCalledTimes(1);
        expect(addAdminToDomain).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, INVITEE_ACCOUNT_ID, INVITEE_LOGIN, 'example.com', false);
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
    });
    it.each([
        ['Approve', approveDomainAdminshipRequest],
        ['Deny', declineDomainAdminshipRequest],
    ] as const)('checks the current admin lock state before pressing %s on an adminship request', async (buttonText, requestAction) => {
        // Given a locked domain admin with a pending adminship request
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: true});
        const screen = render(<DomainAdminsPage {...adminsPageProps} />);
        await screen.findByText(buttonText);

        // When they answer the request
        fireEvent.press(screen.getByText(buttonText));

        // Then the lock explanation is shown and no request is sent, because the server would reject it
        expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
        expect(requestAction).not.toHaveBeenCalled();

        // When the account becomes unlocked and they answer again
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: false});
        screen.rerender(<DomainAdminsPage {...adminsPageProps} />);
        fireEvent.press(screen.getByText(buttonText));

        // Then the request is sent as before
        expect(requestAction).toHaveBeenCalledTimes(1);
    });
});
