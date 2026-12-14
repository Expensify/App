import isCompanyDirectorComplete from '@pages/ReimbursementAccount/NonUSD/utils/isCompanyDirectorComplete';

import CONST from '@src/CONST';
import type {CorpayCompanyDirector} from '@src/types/onyx/ReimbursementAccount';

const director: CorpayCompanyDirector = {
    FullName: 'Jane Director',
    JobTitle: 'CEO',
    Occupation: 'Executive',
    NationalityCitizenship: CONST.COUNTRY.AU,
    DateOfBirth: '1980-01-01',
    CompleteResidentialAddress: '1 George St, Sydney NSW 2000',
    Email: 'jane@example.com',
    TelephoneNo: '+61412345678',
};

describe('isCompanyDirectorComplete', () => {
    it('accepts a non-US director without an SSN', () => {
        // Given a director who isn't a US citizen and has every required detail
        // When checking whether they can be sent to Corpay
        // Then they're complete, because only US citizens need an SSN
        expect(isCompanyDirectorComplete(director)).toBe(true);
    });

    it('rejects a director with a blank required detail', () => {
        // Given a director whose occupation is only whitespace
        // When checking whether they can be sent to Corpay
        // Then they're incomplete, because Auth rejects empty director fields
        expect(isCompanyDirectorComplete({...director, Occupation: '  '})).toBe(false);
    });

    it('requires an SSN for a US director', () => {
        // Given a US director, like one loaded back from the bank account, where Auth strips the SSN
        const usDirector = {...director, NationalityCitizenship: CONST.COUNTRY.US};

        // When checking whether they can be sent to Corpay, with and without an SSN
        // Then they're only complete once the SSN is entered again
        expect(isCompanyDirectorComplete(usDirector)).toBe(false);
        expect(isCompanyDirectorComplete({...usDirector, ssn: '123456789'})).toBe(true);
    });
});
