import type {UpdatePersonalDetailsForWalletParams} from '@libs/API/parameters';

import submitWalletPersonalDetails from '@pages/EnablePayments/shared/submitWalletPersonalDetails';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockUpdatePersonalDetails = jest.fn();
const mockNavigate = jest.fn();

jest.mock('@userActions/Wallet', () => ({
    updatePersonalDetails: (params: UpdatePersonalDetailsForWalletParams) => {
        mockUpdatePersonalDetails(params);
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: (route: string) => {
        mockNavigate(route);
    },
}));

// The form stores phone numbers as significant digits, while the saved private details keep the country code. Both
// represent the same US number, so the function must treat them as unchanged.
const SUBMITTED_PHONE_NUMBER = '2025550123';
const STORED_PHONE_NUMBER_WITH_COUNTRY_CODE = '+12025550123';
const CHANGED_PHONE_NUMBER = '2025559999';

const buildParams = (overrides: Partial<UpdatePersonalDetailsForWalletParams> = {}): UpdatePersonalDetailsForWalletParams => ({
    phoneNumber: SUBMITTED_PHONE_NUMBER,
    legalFirstName: 'Alberta',
    legalLastName: 'Charleson',
    addressStreet: '123 Main St',
    addressCity: 'City',
    addressState: 'CA',
    addressZip: '90001',
    dob: '2000-08-08',
    ssn: '123456789',
    ...overrides,
});

describe('submitWalletPersonalDetails', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        mockUpdatePersonalDetails.mockClear();
        mockNavigate.mockClear();
    });

    it('submits directly without routing to the validateCode screen when the phone number is unchanged (country code normalized)', () => {
        // Given a stored phone number with its country code and the same number submitted as significant digits
        const params = buildParams();

        // When the details are submitted
        submitWalletPersonalDetails(params, STORED_PHONE_NUMBER_WITH_COUNTRY_CODE);

        // Then the two forms count as the same number, so no validateCode is asked for
        expect(mockUpdatePersonalDetails).toHaveBeenCalledWith(params);
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('routes to the validateCode screen when a phone number is set for the first time (none saved yet)', () => {
        // Given no phone number on file

        // When a phone number is submitted
        submitWalletPersonalDetails(buildParams(), undefined);

        // Then the first phone is protected too, so the submission waits for the validateCode
        expect(mockUpdatePersonalDetails).not.toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SETTINGS_ENABLE_PAYMENTS_CONFIRM_VALIDATE_CODE.getRoute());
    });

    it('routes to the validateCode screen and holds the submission when an existing phone number is changed', () => {
        // Given a stored phone number

        // When a different phone number is submitted
        submitWalletPersonalDetails(buildParams({phoneNumber: CHANGED_PHONE_NUMBER}), STORED_PHONE_NUMBER_WITH_COUNTRY_CODE);

        // Then the change waits for the validateCode
        expect(mockUpdatePersonalDetails).not.toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SETTINGS_ENABLE_PAYMENTS_CONFIRM_VALIDATE_CODE.getRoute());
    });

    it('saves every submitted detail to the form draft before routing to the validateCode screen', async () => {
        // Given a form draft that only holds the field the user edited, since pre-filled values (e.g. the legal name)
        // are never drafted
        await Onyx.set(ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS_DRAFT, {phoneNumber: CHANGED_PHONE_NUMBER});
        await waitForBatchedUpdates();

        // When the phone number is changed, which holds the submission until the validateCode is entered
        submitWalletPersonalDetails(buildParams({phoneNumber: CHANGED_PHONE_NUMBER}), STORED_PHONE_NUMBER_WITH_COUNTRY_CODE);
        await waitForBatchedUpdates();

        // Then the draft holds every submitted detail, so the validateCode screen sends the complete request
        const draft = await getOnyxValue(ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS_DRAFT);
        expect(draft).toEqual({
            legalFirstName: 'Alberta',
            legalLastName: 'Charleson',
            addressStreet: '123 Main St',
            addressCity: 'City',
            addressState: 'CA',
            addressZipCode: '90001',
            dob: '2000-08-08',
            ssn: '123456789',
            phoneNumber: CHANGED_PHONE_NUMBER,
        });
        expect(mockUpdatePersonalDetails).not.toHaveBeenCalled();
    });

    it('routes to the validateCode screen of the calling flow when it provides its own route', () => {
        // Given the IOU pay flow, which must open the validateCode screen on top of itself rather than the Settings wallet one
        const payFlowRoute: Route = ROUTES.ENABLE_PAYMENTS;

        // When a phone number is set
        submitWalletPersonalDetails(buildParams(), undefined, () => payFlowRoute);

        // Then the submission is held and the user is sent to the flow's own validateCode route
        expect(mockUpdatePersonalDetails).not.toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith(payFlowRoute);
    });

    it('submits directly without routing to the validateCode screen when no phone number is provided', () => {
        // Given a submission without a phone number
        const params = buildParams({phoneNumber: ''});

        // When the details are submitted
        submitWalletPersonalDetails(params, undefined);

        // Then there is no phone to protect, so the details go straight to the API
        expect(mockUpdatePersonalDetails).toHaveBeenCalledWith(params);
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
