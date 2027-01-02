/** Checks that a company director has every detail Corpay requires before it can be saved with the owner step. */
import CONST from '@src/CONST';
import type {CorpayCompanyDirector} from '@src/types/onyx/ReimbursementAccount';

const REQUIRED_DIRECTOR_FIELDS = [
    'FullName',
    'JobTitle',
    'Occupation',
    'NationalityCitizenship',
    'DateOfBirth',
    'CompleteResidentialAddress',
    'Email',
    'TelephoneNo',
] as const satisfies ReadonlyArray<keyof CorpayCompanyDirector>;

function isCompanyDirectorComplete(director: CorpayCompanyDirector): boolean {
    if (REQUIRED_DIRECTOR_FIELDS.some((field) => !director[field]?.trim())) {
        return false;
    }

    // Corpay requires an SSN for directors who are US citizens
    return director.NationalityCitizenship !== CONST.COUNTRY.US || !!director.ssn;
}

export default isCompanyDirectorComplete;
