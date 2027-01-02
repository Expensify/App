import {act, render} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import {clearDraftValues} from '@libs/actions/FormActions';
import {requestValidateCodeAction} from '@libs/actions/User';
import {suppressFlowDiscardPrompt} from '@libs/Navigation/helpers/discardPromptState';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PrivatePersonalDetailsConfirmValidateCodePage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsConfirmValidateCodePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxKeysModule from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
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
let mockPrivatePersonalDetails: {isLoading: boolean; errorFields?: Record<string, Record<string, string>>} | undefined;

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
        if (key === onyxKeys.PRIVATE_PERSONAL_DETAILS) {
            return [mockPrivatePersonalDetails];
        }
        return [undefined];
    });
});
// The guard needs a navigator and has its own tests in usePrivatePersonalDetailsDiscardConfirmationTest
jest.mock('@hooks/usePrivatePersonalDetailsDiscardConfirmation', () => jest.fn());
jest.mock('@libs/actions/FormActions', () => ({clearDraftValues: jest.fn()}));
jest.mock('@libs/actions/PersonalDetails', () => ({clearPersonalDetailsErrors: jest.fn(), updatePrivatePersonalDetails: jest.fn()}));
jest.mock('@libs/actions/User', () => ({requestValidateCodeAction: jest.fn()}));
jest.mock('@libs/Navigation/helpers/discardPromptState', () => ({suppressFlowDiscardPrompt: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));

function getPage() {
    return (
        <PrivatePersonalDetailsConfirmValidateCodePage
            navigation={createMock<ConfirmPageProps['navigation']>({getState: () => createMock<ReturnType<ConfirmPageProps['navigation']['getState']>>({routes: []})})}
            route={{key: SCREEN_NAME, name: SCREEN_NAME}}
        />
    );
}

describe('PrivatePersonalDetailsConfirmValidateCodePage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockPrivatePersonalDetails = undefined;
    });

    it.each([
        {name: 'uses the work email when the session still holds the old phone', primaryLogin: WORK_EMAIL, sessionEmail: PHONE_LOGIN, expectedEmail: WORK_EMAIL},
        {name: 'passes the primary phone number for the action to normalize', primaryLogin: PHONE_NUMBER, sessionEmail: PHONE_LOGIN, expectedEmail: PHONE_NUMBER},
        {name: 'passes an empty destination when both contacts are missing', primaryLogin: undefined, sessionEmail: undefined, expectedEmail: ''},
    ])('$name', ({primaryLogin, sessionEmail, expectedEmail}) => {
        // Given the primary contact and session email for a user saving personal details
        mockPrimaryLogin = primaryLogin;
        mockSessionEmail = sessionEmail;
        render(getPage());

        // When the confirmation screen requests a security code
        const props = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
        if (!props) {
            throw new Error('Security code form did not render');
        }
        act(() => props.sendValidateCode());

        // Then the request uses the primary contact when available and keeps the personal details reason
        const reasonCode = COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS;
        expect(requestValidateCodeAction).toHaveBeenCalledWith({email: expectedEmail, reasonCode});
    });

    it('leaves without the discard prompt once the details are saved', () => {
        // Given a save in progress, so the draft still holds values the prompt would protect
        mockPrivatePersonalDetails = {isLoading: true};
        const {rerender} = render(getPage());

        // When the save finishes without errors
        mockPrivatePersonalDetails = {isLoading: false};
        rerender(getPage());

        // Then the prompt is muted before going back, since nothing is left unsaved
        expect(clearDraftValues).toHaveBeenCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_PROFILE.route);
        const [suppressOrder] = jest.mocked(suppressFlowDiscardPrompt).mock.invocationCallOrder;
        const [goBackOrder] = jest.mocked(Navigation.goBack).mock.invocationCallOrder;
        expect(suppressOrder).toBeLessThan(goBackOrder);
    });

    it('stays protected when saving fails', () => {
        // Given a save in progress
        mockPrivatePersonalDetails = {isLoading: true};
        const {rerender} = render(getPage());

        // When the server rejects it
        mockPrivatePersonalDetails = {isLoading: false, errorFields: {personalDetails: {error: 'Incorrect code'}}};
        rerender(getPage());

        // Then the draft and the prompt stay, because the edits are still unsaved
        expect(suppressFlowDiscardPrompt).not.toHaveBeenCalled();
        expect(clearDraftValues).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });
});
