import Onyx from 'react-native-onyx';

import type {ReimbursementAccountForm} from '../../src/types/form';
import type {ReimbursementAccount} from '../../src/types/onyx';
import type {ACHDataReimbursementAccount} from '../../src/types/onyx/ReimbursementAccount';

import CONST from '../../src/CONST';
import {getBankAccountIDAsNumber, getStringField} from '../../src/libs/ReimbursementAccountUtils';
import ONYXKEYS from '../../src/ONYXKEYS';
import {getBankInfoStepValues} from '../../src/pages/ReimbursementAccount/NonUSD/utils/getBankInfoStepValues';
import getSubStepValues from '../../src/pages/ReimbursementAccount/utils/getSubStepValues';
import INPUT_IDS from '../../src/types/form/ReimbursementAccountForm';
import createMock from '../utils/createMock';

Onyx.init({keys: ONYXKEYS});

describe('ReimbursementAccountUtils', () => {
    describe('getBankAccountIDAsNumber', () => {
        it('should return DEFAULT_NUMBER_ID when achData is undefined', () => {
            // Given no ACH data
            // When resolving the numeric bank account id
            const result = getBankAccountIDAsNumber(undefined);
            // Then we default to CONST.DEFAULT_NUMBER_ID
            expect(result).toBe(CONST.DEFAULT_NUMBER_ID);
        });

        it('should return DEFAULT_NUMBER_ID when bankAccountID is undefined on achData', () => {
            // Given achData without bank account id
            // When resolving the numeric bank account id
            const result = getBankAccountIDAsNumber(createMock<ACHDataReimbursementAccount>({}));
            // Then we default to CONST.DEFAULT_NUMBER_ID
            expect(result).toBe(CONST.DEFAULT_NUMBER_ID);
        });

        it('should return the existing bankAccountID when present', () => {
            // Given achData with a bank account id
            // When resolving the numeric bank account id
            const result = getBankAccountIDAsNumber(createMock<ACHDataReimbursementAccount>({bankAccountID: 42}));
            // Then we return that id (not the default)
            expect(result).toBe(42);
        });
    });

    /** Saved achData whose company name is null, which the types rule out but server data can hold */
    function createAccountWithNullCompanyName(): ReimbursementAccount {
        const achData = createMock<ACHDataReimbursementAccount>({corpay: {companyName: 'Corpay Inc'}});
        Reflect.set(achData, INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_NAME, null);
        return createMock<ReimbursementAccount>({achData});
    }

    describe('getSubStepValues', () => {
        const {ACH_AUTHORIZATION_FORM, BANK_STATEMENT, COMPANY_NAME} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;
        const {IS_AUTHORIZED_TO_USE_BANK_ACCOUNT} = INPUT_IDS.COMPLETE_VERIFICATION;

        it.each([
            ['the draft value over the saved value', COMPANY_NAME, {companyName: 'Draft Inc'}, {companyName: 'Saved Inc', corpay: {companyName: 'Corpay Inc'}}, 'Draft Inc'],
            ['the corpay value when achData has none', COMPANY_NAME, undefined, {corpay: {companyName: 'Corpay Inc'}}, 'Corpay Inc'],
            ['an empty saved string instead of the corpay value', COMPANY_NAME, undefined, {companyName: '', corpay: {companyName: 'Corpay Inc'}}, ''],
            ['a saved false instead of the default', IS_AUTHORIZED_TO_USE_BANK_ACCOUNT, undefined, {isAuthorizedToUseBankAccount: false}, false],
            ['a saved 0 instead of the default', 'bankAccountID', undefined, {bankAccountID: 0}, 0],
            ['an empty list for a missing attachment', ACH_AUTHORIZATION_FORM, undefined, undefined, []],
            ['an empty list for a missing bank statement', BANK_STATEMENT, undefined, undefined, []],
            ['an empty string for a missing text value', COMPANY_NAME, undefined, undefined, ''],
        ] as const)('returns %s', (_, inputKey, draft, achData, expected) => {
            // Given a draft and saved achData that may hold the key, as the reimbursement account steps read them
            const reimbursementAccount = achData ? createMock<ReimbursementAccount>({achData}) : undefined;

            // When the step fills its fields, as it does each time the user opens it to continue the setup
            const values = getSubStepValues({inputKey}, draft ? createMock<ReimbursementAccountForm>(draft) : undefined, reimbursementAccount);

            // Then reopening the step keeps the user's draft edits and saved blank or false answers, restores values saved only in corpay, and gives a missing text field '' and a missing attachment []
            expect(values[inputKey]).toEqual(expected);
        });

        it('returns the corpay value when the saved achData value is null', () => {
            // Given saved achData whose company name is null, with the name saved in corpay
            const reimbursementAccount = createAccountWithNullCompanyName();

            // When the step fills its fields, as it does each time the user opens it to continue the setup
            const values = getSubStepValues({inputKey: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_NAME}, undefined, reimbursementAccount);

            // Then the null is skipped like a missing value, so the user sees the name saved in corpay
            expect(values[INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_NAME]).toBe('Corpay Inc');
        });
    });

    describe('getBankInfoStepValues', () => {
        const {ROUTING_CODE} = INPUT_IDS.ADDITIONAL_DATA;
        const {BANK_CITY, COMPANY_NAME} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;

        it.each([
            ['the draft value over the saved value', COMPANY_NAME, {companyName: 'Draft Inc'}, {companyName: 'Saved Inc', corpay: {companyName: 'Corpay Inc'}}, 'Draft Inc'],
            ['the draft value over the saved routing number', ROUTING_CODE, {routingCode: '111'}, {routingNumber: '222'}, '111'],
            ['the saved routing number for the routing code', ROUTING_CODE, undefined, {routingNumber: '222'}, '222'],
            ['the corpay value when achData has none', BANK_CITY, undefined, {corpay: {bankCity: 'Sydney'}}, 'Sydney'],
            ['an empty saved string instead of the corpay value', COMPANY_NAME, undefined, {companyName: '', corpay: {companyName: 'Corpay Inc'}}, ''],
            ['an empty string for a missing value', BANK_CITY, undefined, undefined, ''],
        ] as const)('returns %s', (_, inputKey, draft, achData, expected) => {
            // Given a Corpay bank field and saved achData, where the server saves some fields under another key
            const reimbursementAccount = achData ? createMock<ReimbursementAccount>({achData}) : undefined;

            // When the bank info step fills its fields, as it does each time the user opens it to continue the setup
            const values = getBankInfoStepValues({inputKey}, draft ? createMock<ReimbursementAccountForm>(draft) : undefined, reimbursementAccount);

            // Then reopening the step keeps the user's draft edits and a saved blank value, restores the routing number the server saved under another key and values saved only in corpay, and gives a missing field ''
            expect(values[inputKey]).toEqual(expected);
        });

        it('returns the corpay value when the saved achData value is null', () => {
            // Given saved achData whose company name is null, with the name saved in corpay
            const reimbursementAccount = createAccountWithNullCompanyName();

            // When the bank info step fills its fields, as it does each time the user opens it to continue the setup
            const values = getBankInfoStepValues({inputKey: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_NAME}, undefined, reimbursementAccount);

            // Then the null is skipped like a missing value, so the user sees the name saved in corpay
            expect(values[INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_NAME]).toBe('Corpay Inc');
        });
    });

    describe('getStringField', () => {
        const inheritedWebsiteRecord: Record<string, unknown> = {};
        Reflect.setPrototypeOf(inheritedWebsiteRecord, {website: 'https://inherited.example.com'});

        it.each([
            ['a non-empty string field', {website: 'https://example.com'}, 'website', 'https://example.com'],
            ['an empty string field', {website: ''}, 'website', ''],
            ['a missing key', {other: 'value'}, 'website', undefined],
            ['a numeric field', {website: 123}, 'website', undefined],
            ['a boolean field', {website: true}, 'website', undefined],
            ['a null field', {website: null}, 'website', undefined],
            ['an undefined field', {website: undefined}, 'website', undefined],
            ['an array field', {website: ['https://example.com']}, 'website', undefined],
            ['a nested object field', {website: {url: 'https://example.com'}}, 'website', undefined],
            ['an inherited string property', inheritedWebsiteRecord, 'website', undefined],
            ['undefined data', undefined, 'website', undefined],
            ['null data', null, 'website', undefined],
            ['array data', ['https://example.com'], '0', undefined],
            ['primitive string data', 'https://example.com', '0', undefined],
        ] as const)('returns the expected value for %s', (_, data, key, expected) => {
            // Given an unknown reimbursement account form submission or draft object, which callers narrow before sanitizing URLs, saving drafts, or calling bank APIs
            // When reading a text field with getStringField
            const result = getStringField(data, key);

            // Then own string values (including '') are returned as-is while missing, non-string, non-record, and inherited prototype properties return undefined so callers fall back safely
            expect(result).toBe(expected);
        });
    });
});
