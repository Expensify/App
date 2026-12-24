import getStringParam from '@components/Navigation/NavigationTabBar/getStringParam';

import CONST from '@src/CONST';
import type {ReimbursementAccountForm} from '@src/types/form';
import type {FileObject} from '@src/types/utils/Attachment';

import type {OnyxEntry} from 'react-native-onyx';

type BeneficialOwnerValues = {
    firstName: string;
    lastName: string;
    nationality: string;
    ownershipPercentage: string;
    dob: string;
    ssn: string;
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    proofOfOwnership: FileObject[];
    copyOfID: FileObject[];
    addressProof: FileObject[];
    codiceFiscale: FileObject[];
};

function getFileValues(value: string | FileObject[] | undefined): FileObject[] {
    return Array.isArray(value) ? value : [];
}

function getValuesForOwner(beneficialOwnerBeingModifiedID: string, reimbursementAccountDraft: OnyxEntry<ReimbursementAccountForm>): BeneficialOwnerValues {
    if (!reimbursementAccountDraft) {
        return {
            firstName: '',
            lastName: '',
            nationality: '',
            ownershipPercentage: '',
            dob: '',
            ssn: '',
            street: '',
            city: '',
            state: '',
            zipCode: '',
            country: '',
            proofOfOwnership: [],
            copyOfID: [],
            addressProof: [],
            codiceFiscale: [],
        };
    }
    const beneficialOwnerPrefix = CONST.NON_USD_BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA.PREFIX;
    const beneficialOwnerInfoKey = CONST.NON_USD_BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;

    const INPUT_KEYS = {
        firstName: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.FIRST_NAME}`,
        lastName: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.LAST_NAME}`,
        nationality: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.NATIONALITY}`,
        ownershipPercentage: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.OWNERSHIP_PERCENTAGE}`,
        dob: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.DOB}`,
        ssn: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.SSN}`,
        street: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.STREET}`,
        city: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.CITY}`,
        state: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.STATE}`,
        zipCode: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.ZIP_CODE}`,
        country: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.COUNTRY}`,
        proofOfOwnership: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.PROOF_OF_OWNERSHIP}`,
        copyOfID: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.COPY_OF_ID}`,
        addressProof: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.ADDRESS_PROOF}`,
        codiceFiscale: `${beneficialOwnerPrefix}_${beneficialOwnerBeingModifiedID}_${beneficialOwnerInfoKey.CODICE_FISCALE}`,
    } as const;

    return {
        firstName: getStringParam(reimbursementAccountDraft, INPUT_KEYS.firstName) ?? '',
        lastName: getStringParam(reimbursementAccountDraft, INPUT_KEYS.lastName) ?? '',
        nationality: getStringParam(reimbursementAccountDraft, INPUT_KEYS.nationality) ?? '',
        ownershipPercentage: getStringParam(reimbursementAccountDraft, INPUT_KEYS.ownershipPercentage) ?? '',
        dob: getStringParam(reimbursementAccountDraft, INPUT_KEYS.dob) ?? '',
        ssn: getStringParam(reimbursementAccountDraft, INPUT_KEYS.ssn) ?? '',
        street: getStringParam(reimbursementAccountDraft, INPUT_KEYS.street) ?? '',
        city: getStringParam(reimbursementAccountDraft, INPUT_KEYS.city) ?? '',
        state: getStringParam(reimbursementAccountDraft, INPUT_KEYS.state) ?? '',
        zipCode: getStringParam(reimbursementAccountDraft, INPUT_KEYS.zipCode) ?? '',
        country: getStringParam(reimbursementAccountDraft, INPUT_KEYS.country) ?? '',
        proofOfOwnership: getFileValues(reimbursementAccountDraft[INPUT_KEYS.proofOfOwnership]),
        copyOfID: getFileValues(reimbursementAccountDraft[INPUT_KEYS.copyOfID]),
        addressProof: getFileValues(reimbursementAccountDraft[INPUT_KEYS.addressProof]),
        codiceFiscale: getFileValues(reimbursementAccountDraft[INPUT_KEYS.codiceFiscale]),
    };
}

export default getValuesForOwner;
