import {act, render} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import {requestValidateCodeAction} from '@libs/actions/User';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PrivatePersonalDetailsConfirmValidateCodePage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsConfirmValidateCodePage';

import CONST from '@src/CONST';
import type * as OnyxKeysModule from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

import createMock from '../../../utils/createMock';

type ConfirmPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE>;

const SCREEN_NAME = SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE;
const PHONE_NUMBER = '+12025550123';
const PHONE_LOGIN = `${PHONE_NUMBER}${CONST.SMS.DOMAIN}`;
const WORK_EMAIL = 'user@example.com';

let mockPrimaryLogin: string | undefined;
let mockSessionEmail: string | undefined;

jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useOnyx', () => {
    const onyxKeys = jest.requireActual<typeof OnyxKeysModule>('@src/ONYXKEYS').default;
    return jest.fn((key: string, options?: {selector?: (value: {email: string | undefined}) => unknown}) => {
        if (key === onyxKeys.ACCOUNT) {
            return [{primaryLogin: mockPrimaryLogin}];
        }
        if (key === onyxKeys.SESSION) {
            return [options?.selector?.({email: mockSessionEmail})];
        }
        return [undefined];
    });
});
jest.mock('@libs/actions/FormActions', () => ({clearDraftValues: jest.fn()}));
jest.mock('@libs/actions/PersonalDetails', () => ({clearPersonalDetailsErrors: jest.fn(), updatePrivatePersonalDetails: jest.fn()}));
jest.mock('@libs/actions/User', () => ({requestValidateCodeAction: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));

describe('PrivatePersonalDetailsConfirmValidateCodePage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it.each([
        {name: 'uses the work email when the session still holds the old phone', primaryLogin: WORK_EMAIL, sessionEmail: PHONE_LOGIN, expectedEmail: WORK_EMAIL},
        {name: 'uses a full phone login when the primary contact is a phone', primaryLogin: PHONE_NUMBER, sessionEmail: PHONE_LOGIN, expectedEmail: PHONE_LOGIN},
        {name: 'leaves the destination unset when both contacts are missing', primaryLogin: undefined, sessionEmail: undefined, expectedEmail: undefined},
    ])('$name', ({primaryLogin, sessionEmail, expectedEmail}) => {
        // Given the primary contact and session email for a user saving personal details
        mockPrimaryLogin = primaryLogin;
        mockSessionEmail = sessionEmail;
        render(
            <PrivatePersonalDetailsConfirmValidateCodePage
                navigation={createMock<ConfirmPageProps['navigation']>({})}
                route={{key: SCREEN_NAME, name: SCREEN_NAME}}
            />,
        );

        // When the confirmation screen requests a security code
        const props = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
        if (!props) {
            throw new Error('Security code form did not render');
        }
        act(() => props.sendValidateCode());

        // Then the request uses the primary contact when available and keeps the personal details reason
        const reasonCode = COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS;
        expect(requestValidateCodeAction).toHaveBeenCalledWith(expectedEmail ? {email: expectedEmail, reasonCode} : {reasonCode});
    });
});
