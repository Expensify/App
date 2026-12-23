// Covers the locked-account check when the reset domain form is submitted, including when the page is opened from a direct link.
import {fireEvent, render} from '@testing-library/react-native';

import {useLockedAccountState} from '@components/LockedAccountModalProvider';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {DomainSplitNavigatorParamList} from '@navigation/types';

import DomainResetDomainPage from '@pages/domain/DomainResetPage';

import {resetDomain} from '@userActions/Domain';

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
const DOMAIN_NAME = 'example.com';
const ADMIN_PERMISSION_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0` as const;
const mockShowLockedAccountModal = jest.fn();

jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: jest.fn(() => ({isAccountLocked: false})),
    useLockedAccountActions: () => ({showLockedAccountModal: mockShowLockedAccountModal}),
}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@userActions/Domain', () => ({resetDomain: jest.fn()}));
jest.mock('@navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn(), goBack: jest.fn()}}));
jest.mock('@components/ScreenWrapper', () => ({__esModule: true, default: ({children}: PropsWithChildren) => children}));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => ({__esModule: true, default: () => null}));
jest.mock('@components/RenderHTML', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Form/InputWrapper', () => ({__esModule: true, default: () => null}));
// The form's validation is covered elsewhere, so the mock submits directly to exercise only the submit handler.
jest.mock('@components/Form/FormProvider', () => {
    const {Pressable, Text} = jest.requireActual<{Pressable: React.ComponentType<PressableProps>; Text: React.ComponentType<TextProps>}>('react-native');
    return {
        __esModule: true,
        default: ({onSubmit, submitButtonText}: {onSubmit: () => void; submitButtonText: string}) => (
            <Pressable
                accessibilityRole="button"
                onPress={onSubmit}
            >
                <Text>{submitButtonText}</Text>
            </Pressable>
        ),
    };
});

const pageProps = createMock<PlatformStackScreenProps<DomainSplitNavigatorParamList, typeof SCREENS.DOMAIN.RESET_DOMAIN>>({
    route: {key: 'domain-reset', name: SCREENS.DOMAIN.RESET_DOMAIN, params: {domainAccountID: DOMAIN_ACCOUNT_ID, accountID: ADMIN_ACCOUNT_ID}},
});

describe('DomainResetPage for locked accounts', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, {
            email: `+@${DOMAIN_NAME}`,
            [ADMIN_PERMISSION_KEY]: ADMIN_ACCOUNT_ID,
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it.each([true, false])('checks the current admin lock state (%s) before resetting the domain', async (isAccountLocked) => {
        // Given the only admin of a domain, whose account may be locked, on the reset page
        jest.mocked(useLockedAccountState).mockReturnValue({isAccountLocked});
        const screen = render(<DomainResetDomainPage {...pageProps} />);
        await screen.findByText('domain.admins.resetDomain');

        // When they submit the reset form
        fireEvent.press(screen.getByText('domain.admins.resetDomain'));

        // Then locked admins get the lock explanation without a request the server would reject, while unlocked admins reset the domain
        if (isAccountLocked) {
            expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
            expect(resetDomain).not.toHaveBeenCalled();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        } else {
            expect(mockShowLockedAccountModal).not.toHaveBeenCalled();
            expect(resetDomain).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, DOMAIN_NAME);
            expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.DOMAINS_LIST.route);
        }
    });
});
