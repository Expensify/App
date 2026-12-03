import getABADepositAccountPrefill from '@pages/settings/Wallet/ABADepositAccount/getABADepositAccountPrefill';

import CONST from '@src/CONST';
import type {PrivatePersonalDetails} from '@src/types/onyx';

describe('getABADepositAccountPrefill', () => {
    it('fills the name and the current Australian address', () => {
        // Given a user who saved their legal name and moved, so the current address is not the last one
        const privatePersonalDetails: PrivatePersonalDetails = {
            legalFirstName: 'Alice',
            legalLastName: 'Nguyen',
            addresses: [
                {street: '42 Oak Ave\nUnit 3', city: 'Sydney', state: 'NSW', zip: '2000', country: CONST.COUNTRY.AU, current: true},
                {street: '1 Old Rd', city: 'Perth', state: 'WA', zip: '6000', country: CONST.COUNTRY.AU},
            ],
        };

        // When the ABA deposit account form gets its starting values
        const prefill = getABADepositAccountPrefill(privatePersonalDetails);

        // Then they come from the current address, with both street lines on the one billing address input the form has
        expect(prefill).toEqual({
            firstName: 'Alice',
            lastName: 'Nguyen',
            billingAddress: '42 Oak Ave, Unit 3',
            city: 'Sydney',
        });
    });

    it('fills an address saved with the country name', () => {
        // Given an older address that holds the country name instead of its code
        const privatePersonalDetails: PrivatePersonalDetails = {
            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            addresses: [{street: '42 Oak Ave', city: 'Sydney', state: 'NSW', zip: '2000', country: 'Australia', current: true}],
        };

        // When the ABA deposit account form gets its starting values
        const prefill = getABADepositAccountPrefill(privatePersonalDetails);

        // Then the address is still recognized as Australian
        expect(prefill.billingAddress).toBe('42 Oak Ave');
        expect(prefill.city).toBe('Sydney');
    });

    it('leaves out an address in another country', () => {
        // Given a user whose saved address is outside Australia, which the billing address search can't pick
        const privatePersonalDetails: PrivatePersonalDetails = {
            legalFirstName: 'Alice',
            legalLastName: 'Nguyen',
            addresses: [{street: '42 Oak Ave', city: 'Austin', state: 'TX', zip: '78704', country: CONST.COUNTRY.US, current: true}],
        };

        // When the ABA deposit account form gets its starting values
        const prefill = getABADepositAccountPrefill(privatePersonalDetails);

        // Then only the name is filled, so the user enters the account's Australian address themselves
        expect(prefill).toEqual({firstName: 'Alice', lastName: 'Nguyen', billingAddress: undefined, city: undefined});
    });
});
