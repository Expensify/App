import {getSubPageValues} from '@pages/MissingPersonalDetails/utils';

import type {PersonalDetailsForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';
import type {PrivatePersonalDetails} from '@src/types/onyx';
import type {Address} from '@src/types/onyx/PrivatePersonalDetails';

const baseAddress: Omit<Address, 'street'> = {city: 'Springfield', state: 'IL', zip: '62701', country: 'US', current: true};

describe('MissingPersonalDetails getSubPageValues', () => {
    it('uses address.street2 when the cardholder has no draft for line 2', () => {
        // Given a cardholder whose saved address keeps the unit number in street2, so a save that ignores it would wipe the unit
        const privatePersonalDetails: PrivatePersonalDetails = {addresses: [{...baseAddress, street: '123 Main St', street2: 'Apt 4B'}]};

        // When the values are built without a draft
        const values = getSubPageValues(privatePersonalDetails, undefined);

        // Then line 2 comes from address.street2, so confirmation and save keep the unit number
        expect(values[INPUT_IDS.ADDRESS_LINE_1]).toBe('123 Main St');
        expect(values[INPUT_IDS.ADDRESS_LINE_2]).toBe('Apt 4B');
    });

    it('keeps an empty draft line 2 when the cardholder cleared it', () => {
        // Given a saved street2 and a draft where the cardholder deliberately cleared line 2
        const privatePersonalDetails: PrivatePersonalDetails = {addresses: [{...baseAddress, street: '123 Main St', street2: 'Apt 4B'}]};

        const draft: PersonalDetailsForm = {
            [INPUT_IDS.LEGAL_FIRST_NAME]: 'Jane',
            [INPUT_IDS.LEGAL_LAST_NAME]: 'Doe',
            [INPUT_IDS.DATE_OF_BIRTH]: '1990-01-01',
            [INPUT_IDS.PHONE_NUMBER]: '+15555555555',
            [INPUT_IDS.ADDRESS_LINE_1]: '123 Main St',
            [INPUT_IDS.ADDRESS_LINE_2]: '',
            [INPUT_IDS.CITY]: 'Springfield',
            [INPUT_IDS.STATE]: 'IL',
            [INPUT_IDS.ZIP_POST_CODE]: '62701',
            [INPUT_IDS.COUNTRY]: 'US',
        };

        // When the values are built
        const values = getSubPageValues(privatePersonalDetails, draft);

        // Then the cleared value wins over the stored street2
        expect(values[INPUT_IDS.ADDRESS_LINE_2]).toBe('');
    });

    it('falls back to the second line of street when street2 is missing', () => {
        // Given older address data that stores both lines in street separated by a newline
        const privatePersonalDetails: PrivatePersonalDetails = {addresses: [{...baseAddress, street: '123 Main St\nApt 4B'}]};

        // When the values are built without a draft
        const values = getSubPageValues(privatePersonalDetails, undefined);

        // Then the lines are split from street
        expect(values[INPUT_IDS.ADDRESS_LINE_1]).toBe('123 Main St');
        expect(values[INPUT_IDS.ADDRESS_LINE_2]).toBe('Apt 4B');
    });
});
