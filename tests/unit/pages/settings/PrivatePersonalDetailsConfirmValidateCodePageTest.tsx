/** Covers verification and return navigation for the shared private personal details form. */
import {act, render} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useOnyx from '@hooks/useOnyx';

import {updatePrivatePersonalDetails} from '@libs/actions/PersonalDetails';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PrivatePersonalDetailsConfirmValidateCodePage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsConfirmValidateCodePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PrivatePersonalDetails} from '@src/types/onyx';

import React from 'react';

type ConfirmPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE | typeof SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS_CONFIRM_VALIDATE_CODE
>;

jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/usePrimaryContactMethod', () => () => 'test@example.com');
jest.mock('@libs/actions/FormActions', () => ({clearDraftValues: jest.fn()}));
jest.mock('@libs/actions/PersonalDetails', () => ({updatePrivatePersonalDetails: jest.fn(), clearPersonalDetailsErrors: jest.fn()}));
jest.mock('@libs/actions/User', () => ({requestValidateCodeAction: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));

function renderConfirmation(
    routes: Array<{name: string; params?: Record<string, string | undefined>}>,
    name: ConfirmPageProps['route']['name'] = SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE,
) {
    // Only navigation state is used to resolve the destination after verification.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const navigation = {getState: () => ({routes}), getParent: () => undefined} as ConfirmPageProps['navigation'];
    const page = (
        <PrivatePersonalDetailsConfirmValidateCodePage
            navigation={navigation}
            route={{key: 'confirm', name}}
        />
    );
    const result = render(page);
    return () => result.rerender(React.cloneElement(page));
}

describe('Private personal details verification', () => {
    let privatePersonalDetails: PrivatePersonalDetails;

    beforeEach(() => {
        jest.clearAllMocks();
        privatePersonalDetails = {};
        jest.mocked(useOnyx).mockImplementation((key) => [key === ONYXKEYS.PRIVATE_PERSONAL_DETAILS ? privatePersonalDetails : undefined, {status: 'loaded'}]);
    });

    it.each([
        {routes: [{name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}], destination: ROUTES.SETTINGS_PREFERENCES},
        {routes: [{name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS}], destination: ROUTES.SETTINGS_PROFILE.route},
        {routes: [], destination: ROUTES.SETTINGS_PROFILE.route},
        {
            routes: [{name: SCREENS.DOMAIN_CARD.DOMAIN_CARD_DETAIL, params: {cardID: '123'}}, {name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS}],
            destination: ROUTES.SETTINGS_DOMAIN_CARD_DETAIL.getRoute('123'),
        },
        {
            routes: [{name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}, {name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS}],
            destination: ROUTES.SETTINGS_PROFILE.route,
        },
        {
            routes: [{name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS}, {name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}],
            destination: ROUTES.SETTINGS_PREFERENCES,
        },
    ])('returns to $destination only after a successful verified save', ({routes, destination}) => {
        // Given verification opened from Preferences, Profile, or a card
        const refresh = renderConfirmation(routes);

        // When the code is submitted and the update is pending
        act(() => jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0].handleSubmitForm('123456'));
        expect(updatePrivatePersonalDetails).toHaveBeenCalledWith(expect.any(Object), '123456', CONST.DEFAULT_COUNTRY_CODE);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        privatePersonalDetails = {isLoading: true};
        refresh();
        expect(Navigation.goBack).not.toHaveBeenCalled();

        // Then successful completion returns to the latest form's originating flow
        privatePersonalDetails = {isLoading: false};
        refresh();
        expect(Navigation.goBack).toHaveBeenCalledWith(destination);
    });

    it('stays on verification when saving fails', () => {
        // Given a pending save from the Preferences form
        privatePersonalDetails = {isLoading: true};
        const refresh = renderConfirmation([{name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}]);

        // When the server rejects the update
        privatePersonalDetails = {isLoading: false, errorFields: {personalDetails: {[Date.now()]: 'Invalid code'}}};
        refresh();

        // Then the error can be corrected without navigating away
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('returns to Preferences after saving a reloaded confirmation with no form history', () => {
        // Given the Preferences confirmation reconstructed without the preceding form
        const refresh = renderConfirmation([], SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS_CONFIRM_VALIDATE_CODE);

        // When a verified update completes
        privatePersonalDetails = {isLoading: true};
        refresh();
        privatePersonalDetails = {isLoading: false};
        refresh();

        // Then the URL origin wins even without navigation history
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_PREFERENCES);
    });

    it('returns to Home address when cancelling a reloaded Preferences confirmation', () => {
        // Given a reloaded Preferences confirmation with no preceding form
        renderConfirmation([], SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS_CONFIRM_VALIDATE_CODE);

        // When the user cancels verification
        act(() => jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0].onClose?.());

        // Then the form opens in Preferences instead of Profile
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_HOME_ADDRESS, {compareParams: false});
    });

    it.each([{}, {from: 'link'}, {country: 'US'}, {country: 'US', from: 'link'}])('returns to the existing Preferences form regardless of params %j', (params) => {
        // Given verification opened from a Home address deep link
        renderConfirmation([{name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS, params}], SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS_CONFIRM_VALIDATE_CODE);

        // When verification is cancelled
        act(() => jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0].onClose?.());

        // Then incidental query params cannot cause destination matching to replace verification with a duplicate form
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_HOME_ADDRESS, {compareParams: false});
        expect(updatePrivatePersonalDetails).not.toHaveBeenCalled();
    });

    it('pops back to the existing Profile form on cancellation', () => {
        // Given verification opened from Profile with a field-focus parameter
        renderConfirmation([{name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS, params: {fieldToFocus: 'addressLine1'}}]);

        // When verification is cancelled
        act(() => jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0].onClose?.());

        // Then no replacement form or Profile screen is opened
        expect(Navigation.goBack).toHaveBeenCalledWith();
        expect(updatePrivatePersonalDetails).not.toHaveBeenCalled();
    });
});
