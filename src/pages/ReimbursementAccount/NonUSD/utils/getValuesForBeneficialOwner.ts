import {getStringField} from '@libs/ReimbursementAccountUtils';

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
        firstName: getStringField(reimbursementAccountDraft, INPUT_KEYS.firstName) ?? '',
        lastName: getStringField(reimbursementAccountDraft, INPUT_KEYS.lastName) ?? '',
        nationality: getStringField(reimbursementAccountDraft, INPUT_KEYS.nationality) ?? '',
        ownershipPercentage: getStringField(reimbursementAccountDraft, INPUT_KEYS.ownershipPercentage) ?? '',
        dob: getStringField(reimbursementAccountDraft, INPUT_KEYS.dob) ?? '',
        ssn: getStringField(reimbursementAccountDraft, INPUT_KEYS.ssn) ?? '',
        street: getStringField(reimbursementAccountDraft, INPUT_KEYS.street) ?? '',
        city: getStringField(reimbursementAccountDraft, INPUT_KEYS.city) ?? '',
        state: getStringField(reimbursementAccountDraft, INPUT_KEYS.state) ?? '',
        zipCode: getStringField(reimbursementAccountDraft, INPUT_KEYS.zipCode) ?? '',
        country: getStringField(reimbursementAccountDraft, INPUT_KEYS.country) ?? '',
        proofOfOwnership: getFileValues(reimbursementAccountDraft[INPUT_KEYS.proofOfOwnership]),
        copyOfID: getFileValues(reimbursementAccountDraft[INPUT_KEYS.copyOfID]),
        addressProof: getFileValues(reimbursementAccountDraft[INPUT_KEYS.addressProof]),
        codiceFiscale: getFileValues(reimbursementAccountDraft[INPUT_KEYS.codiceFiscale]),
    };
}

export default getValuesForOwner;
