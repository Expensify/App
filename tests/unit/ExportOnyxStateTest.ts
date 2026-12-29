import {collectionKeysToRemove, emailRegex, keysToMask, maskOnyxState, ONYX_KEY_EXPORT_RULES, onyxKeysToMaskFragileData, onyxKeysToRemove, safeOnyxKeys} from '@libs/ExportOnyxState/masking';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {DynamicFormSensitiveAnswers} from '@src/types/onyx';

describe('maskOnyxState', () => {
    const mockSession = {
        authToken: 'sensitive-auth-token',
        encryptedAuthToken: 'sensitive-encrypted-token',
        email: 'user@example.com',
        accountID: 12345,
        loading: false,
        creationDate: '2024-01-01',
    };

    it('masks the tag level names stored with an Insights dashboard', () => {
        // Given a Spend dashboard whose tag levels are named after a client
        const input = {[`${ONYXKEYS.COLLECTION.INSIGHTS}${CONST.INSIGHTS.DASHBOARD.SPEND}_1`]: {tagLevels: [{level: 1, names: ['Private client', 'Region']}]}};

        // When the state is exported with masking on
        const result = maskOnyxState(input, true);

        // Then the names are masked like tag-list names, while the level positions stay readable
        expect(result).toEqual({[`${ONYXKEYS.COLLECTION.INSIGHTS}${CONST.INSIGHTS.DASHBOARD.SPEND}_1`]: {tagLevels: [{level: 1, names: ['***', '***']}]}});
    });

    it('masks the tag level names stored for an Insights request', () => {
        // Given the levels stored for a Spend request, named after a client
        const key = `${ONYXKEYS.COLLECTION.INSIGHTS_TAG_LEVELS}${CONST.INSIGHTS.DASHBOARD.SPEND}_1`;
        const input = {[key]: {requestID: '1', requestedAt: 1, inputQuery: 'policyID:A', tagLevels: [{level: 1, names: ['Private client']}]}};

        // When the state is exported with masking on
        const result = maskOnyxState(input, true);

        // Then the names are masked while the level positions stay readable
        expect(result).toEqual({[key]: expect.objectContaining({tagLevels: [{level: 1, names: ['***']}]})});
    });

    it('preserves recursive categories and redacts private values in mutable and readonly arrays', () => {
        // Given exported state with unknown nested values, both array categories and masked-key arrays
        const readonlyItems: readonly unknown[] = [null, undefined, 7, {merchant: 'Private merchant', nested: ['user@example.com', {authToken: 'Private token'}]}];
        const input = {
            mutableItems: [null, undefined, false, 3, 'plain value', {name: 'Private name'}],
            readonlyItems,
            emptyArray: [],
            nullValue: null,
            undefinedValue: undefined,
            scalar: 42,
            edits: [{text: 'Private edit'}, 'Private edit'],
        };

        // When fragile masking recurses through the real export seam
        const result = maskOnyxState(input, true);

        // Then records and arrays retain their categories, including null, undefined and scalar entries
        expect(result.nullValue).toBeNull();
        expect(result).toHaveProperty('undefinedValue', undefined);
        expect(result.scalar).toBe(42);
        expect(result.emptyArray).toEqual([]);
        expect(result.edits).toEqual(['***', '***']);
        expect(Array.isArray(result.mutableItems)).toBe(true);
        expect(Array.isArray(result.readonlyItems)).toBe(true);
        if (!Array.isArray(result.mutableItems) || !Array.isArray(result.readonlyItems)) {
            throw new Error('Expected masked export arrays');
        }
        expect(result.mutableItems.slice(0, 5)).toEqual([null, undefined, false, 3, 'plain value']);
        expect(result.readonlyItems.slice(0, 3)).toEqual([null, undefined, 7]);
        const record: unknown = result.readonlyItems.at(3);
        if (!isRecord(record) || !Array.isArray(record.nested)) {
            throw new Error('Expected a masked nested export record');
        }
        const nestedRecord: unknown = record.nested.at(1);
        expect(nestedRecord).toBeDefined();
        if (!isRecord(nestedRecord)) {
            throw new Error('Expected a masked private token record');
        }
        expect(record.merchant).not.toBe('Private merchant');
        expect(record.nested.at(0)).not.toBe('user@example.com');
        expect(nestedRecord.authToken).not.toBe('Private token');
        expect(input.readonlyItems).toBe(readonlyItems);
    });

    it('reuses one email replacement across keys, strings and nested arrays', () => {
        // Given the same email stored in the key and several erased export values
        const email = 'consistent@example.com';
        const input = {emailOccurrences: {[email]: {email, nested: [email], sentence: `Contact ${email} now`}}, other: email};

        // When fragile masking exports all occurrences together
        const result = maskOnyxState(input, true);

        // Then every occurrence uses the same replacement and the original email is absent
        const occurrences = result.emailOccurrences;
        expect(occurrences).toBeDefined();
        if (!isRecord(occurrences)) {
            throw new Error('Expected the stable email occurrences record');
        }
        const replacement = Object.keys(occurrences).at(0);
        expect(replacement).toBeDefined();
        if (!replacement || !isRecord(occurrences[replacement])) {
            throw new Error('Expected a masked email key and record');
        }
        const maskedRecord = occurrences[replacement];
        expect(replacement).not.toBe(email);
        expect(replacement).toMatch(emailRegex);
        expect(maskedRecord.email).toBe(replacement);
        expect(maskedRecord.nested).toEqual([replacement]);
        expect(maskedRecord.sentence).toBe(`Contact ${replacement} now`);
        expect(result.other).toBe(replacement);
        expect(JSON.stringify(result)).not.toContain(email);
    });

    it('preserves an email outer export key with its existing undefined wrapper value', () => {
        // Given an email at the outer key where the wrapper reads the original name after masking
        const email = 'outer@example.com';

        // When the real exporter masks the wrapped entry
        const result = maskOnyxState({[email]: {email}}, true);

        // Then the outer key stays present with the original wrapper result
        expect(Object.keys(result)).toEqual([email]);
        expect(result).toHaveProperty([email], undefined);
    });

    it.each([false, true])('removes private keys and applies rules before fragile masking when enabled is %s', (isMaskingEnabled) => {
        // Given a removed key, a safe key and a collection rule where maskList precedes allowList
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}123`;
        const readonlyReports = [{reportID: '123', ownerAccountID: 42, reportName: 'Private report', nested: {amount: -12, invalidAmount: Infinity, created: '2024-01-01'}}] as const;
        const input = {
            [ONYXKEYS.MAPBOX_ACCESS_TOKEN]: 'Private token',
            [ONYXKEYS.CURRENT_DATE]: '2024-01-01',
            [reportKey]: readonlyReports,
            unknownData: {name: 'Private unknown name'},
        };

        // When the export applies its rules in either toggle state
        const result = maskOnyxState(input, isMaskingEnabled);

        // Then private keys are removed, safe data survives, and rule arrays stay arrays
        expect(result).not.toHaveProperty(ONYXKEYS.MAPBOX_ACCESS_TOKEN);
        expect(result[ONYXKEYS.CURRENT_DATE]).toBe('2024-01-01');
        const reports = result[reportKey];
        if (!Array.isArray(reports)) {
            throw new Error('Expected rule-processed report array');
        }
        const report: unknown = reports.at(0);
        expect(report).toBeDefined();
        if (!isRecord(report) || !isRecord(report.nested)) {
            throw new Error('Expected the rule-processed report and nested values');
        }
        expect(report.reportID).toBe('123');
        expect(report.ownerAccountID).toBe('***');
        expect(report.reportName).not.toBe('Private report');
        expect(report.nested.amount).toBeLessThan(0);
        expect(report.nested.invalidAmount).toBe(0);
        expect(report.nested.created).toBe('2024-01-01');
        if (!isRecord(result.unknownData)) {
            throw new Error('Expected the unruled export record');
        }
        if (isMaskingEnabled) {
            expect(result.unknownData.name).not.toBe(input.unknownData.name);
        } else {
            expect(result.unknownData).toEqual(input.unknownData);
        }
    });

    it('removes updates to nvp_whatsAppPhones from queued and in-flight requests', () => {
        // Given an offline WhatsApp disconnect, whose queued copies of the Onyx updates use the phone number as an object key
        const phone = '+16475551234';
        const loadingUpdate = {onyxMethod: 'merge', key: ONYXKEYS.IS_LOADING_REPORT_DATA, value: false};
        const phoneUpdate = {onyxMethod: 'merge', key: ONYXKEYS.NVP_WHATSAPP_PHONES, value: {[phone]: true}};
        const request = {command: 'SetContactMethodWhatsAppPreference', successData: [phoneUpdate, loadingUpdate], failureData: [phoneUpdate, loadingUpdate]};

        // When the state is exported with masking on
        const result = maskOnyxState({[ONYXKEYS.PERSISTED_REQUESTS]: [request], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: request}, true);

        // Then the phone number is gone, while the request and its other updates stay useful for debugging
        const exportedRequest = {...request, successData: [loadingUpdate], failureData: [loadingUpdate]};
        expect(result).toEqual({[ONYXKEYS.PERSISTED_REQUESTS]: [exportedRequest], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: exportedRequest});
    });

    const sensitiveAnswers: DynamicFormSensitiveAnswers = {[ONYXKEYS.FORMS.DYNAMIC_FORM_LIST_ITEM_FORM]: {ssn: 'private-social-security-number'}};
    const whatsAppPhone = '+16475551234';
    it.each([
        ['dynamic form sensitive answers', ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS, sensitiveAnswers, 'private-social-security-number', false],
        ['dynamic form sensitive answers', ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS, sensitiveAnswers, 'private-social-security-number', true],
        ['nvp_whatsAppPhones', ONYXKEYS.NVP_WHATSAPP_PHONES, {[whatsAppPhone]: true}, whatsAppPhone, false],
        ['nvp_whatsAppPhones', ONYXKEYS.NVP_WHATSAPP_PHONES, {[whatsAppPhone]: true}, whatsAppPhone, true],
    ])('removes %s entirely when masking is %s', (_label, key, value, sensitiveFragment, isMaskingEnabled) => {
        // Given a key holding sensitive values or raw E.164 phone keys that must never appear in exports
        const input = {[key]: value, [ONYXKEYS.CURRENT_DATE]: '2024-01-01'};

        // When the export runs with either toggle state, since removal must precede optional redaction
        const result = maskOnyxState(input, isMaskingEnabled);

        // Then the sensitive key is absent rather than present with masked or raw values
        expect(result).not.toHaveProperty(key);
        expect(JSON.stringify(result)).not.toContain(sensitiveFragment);
        expect(result[ONYXKEYS.CURRENT_DATE]).toBe(input[ONYXKEYS.CURRENT_DATE]);
    });

    it.each([false, true])('redacts custom accounting software names when masking is %s', (isMaskingEnabled) => {
        // Given a draft whose free-text answer can contain private information
        const input = {[ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]: {integration: 'other', name: 'Private software name'}};
        // When exporting in either masking mode
        const result = maskOnyxState(input, isMaskingEnabled);
        // Then the integration is retained but the free-text name is redacted
        expect(result[ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]).toHaveProperty('integration', 'other');
        expect(result[ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]).toHaveProperty('name', expect.any(String));
        expect(JSON.stringify(result)).not.toContain('Private software name');
    });

    it('propagates collection, title and reservation context through nested records and arrays', () => {
        // Given action text, a special title node and reservation fields requiring full masking
        const actionKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}123`;
        const input = {
            [actionKey]: {action: {message: [{text: 'Private text', html: '<p>Private text</p>'}]}},
            // eslint-disable-next-line @typescript-eslint/naming-convention -- Preserve the persisted title key consumed by the masker.
            expensify_text_title: {value: 'Private title'},
            reservationList: [{location: 'Private location', children: [{note: 'Private note', date: '2024-01-01'}]}],
        };

        // When the fragile masker descends across the original parent contexts
        const result = maskOnyxState(input, true);

        // Then action messages are redacted and title and reservation data cannot leak
        expect(result[actionKey]).toEqual({action: {message: [{text: '***', html: '***'}]}});
        expect(JSON.stringify(result)).not.toContain('Private');
        expect(JSON.stringify(result)).not.toContain('2024-01-01');
        expect(Array.isArray(result.reservationList)).toBe(true);
        if (!Array.isArray(result.reservationList)) {
            throw new Error('Expected a masked reservation array');
        }
        const reservation: unknown = result.reservationList.at(0);
        expect(reservation).toBeDefined();
        if (!isRecord(reservation) || !Array.isArray(reservation.children)) {
            throw new Error('Expected the reservation and nested children');
        }
        const reservationChild: unknown = reservation.children.at(0);
        expect(reservationChild).toBeDefined();
        if (!isRecord(reservationChild)) {
            throw new Error('Expected the masked reservation child');
        }
        expect(typeof reservationChild.date).toBe('string');
        expect(reservationChild.date).not.toBe('2024-01-01');
        if (!isRecord(result.expensify_text_title)) {
            throw new Error('Expected an exported title record');
        }
        expect(result.expensify_text_title.value).toHaveLength(input.expensify_text_title.value.length);
    });

    describe('whitelist functionality', () => {
        it('should only export whitelisted fields from session', () => {
            // preservedUserSession holds a full Session (tokens included) and must be masked exactly like session
            const input = {session: mockSession, [ONYXKEYS.PRESERVED_USER_SESSION]: mockSession};
            const result = maskOnyxState(input);
            const session = result.session;
            const preservedUserSession = result.preservedUserSession;

            if (!isRecord(session) || !isRecord(preservedUserSession)) {
                throw new Error('Expected session records in masked Onyx state');
            }

            expect(result).toMatchObject({
                session: {
                    email: 'user@example.com',
                    accountID: 12345,
                    loading: false,
                    creationDate: '2024-01-01',
                },
                preservedUserSession: {
                    email: 'user@example.com',
                    accountID: 12345,
                },
            });
            expect(typeof session.authToken).toBe('string');
            expect(typeof session.encryptedAuthToken).toBe('string');
            expect(typeof preservedUserSession.authToken).toBe('string');
            expect(typeof preservedUserSession.encryptedAuthToken).toBe('string');
            if (
                typeof session.authToken !== 'string' ||
                typeof session.encryptedAuthToken !== 'string' ||
                typeof preservedUserSession.authToken !== 'string' ||
                typeof preservedUserSession.encryptedAuthToken !== 'string'
            ) {
                throw new Error('Expected masked session tokens');
            }
            expect(session.authToken).toHaveLength('sensitive-auth-token'.length);
            expect(session.encryptedAuthToken).toHaveLength('sensitive-encrypted-token'.length);
            expect(preservedUserSession.authToken).toHaveLength('sensitive-auth-token'.length);
            expect(preservedUserSession.encryptedAuthToken).toHaveLength('sensitive-encrypted-token'.length);
            expect(session.authToken).not.toBe('sensitive-auth-token');
            expect(session.encryptedAuthToken).not.toBe('sensitive-encrypted-token');
            expect(preservedUserSession.authToken).not.toBe('sensitive-auth-token');
            expect(preservedUserSession.encryptedAuthToken).not.toBe('sensitive-encrypted-token');
        });

        it('should mask fields in maskList while preserving structure', () => {
            const mockAccount = {
                validated: true,
                isFromPublicDomain: false,
                isUsingExpensifyCard: true,
                primaryLogin: 'user@example.com',
                requiresTwoFactorAuth: true,
            };

            const input = {[ONYXKEYS.ACCOUNT]: mockAccount};
            const result = maskOnyxState(input);
            const account = result.account;

            if (!isRecord(account)) {
                throw new Error('Expected an account record in masked Onyx state');
            }

            expect(result).toMatchObject({
                account: {
                    validated: true,
                    isFromPublicDomain: false,
                    isUsingExpensifyCard: true,
                    requiresTwoFactorAuth: '***',
                },
            });
            expect(typeof account.primaryLogin).toBe('string');
            if (typeof account.primaryLogin !== 'string') {
                throw new Error('Expected a masked primary login');
            }
            expect(account.primaryLogin).toHaveLength('user@example.com'.length);
            expect(account.primaryLogin).not.toBe('user@example.com');
        });

        it('should redact fields not in allowList or maskList', () => {
            const input = {
                session: {
                    ...mockSession,
                    customField: 'should-be-redacted',
                    anotherField: 'also-redacted',
                },
            };
            const result = maskOnyxState(input);
            const session = result.session;

            if (!isRecord(session)) {
                throw new Error('Expected a session record in masked Onyx state');
            }

            expect(result).toMatchObject({
                session: {
                    email: 'user@example.com',
                    accountID: 12345,
                },
            });
            expect(typeof session.customField).toBe('string');
            expect(typeof session.anotherField).toBe('string');
            if (typeof session.customField !== 'string' || typeof session.anotherField !== 'string') {
                throw new Error('Expected masked custom session fields');
            }
            expect(session.customField).toHaveLength('should-be-redacted'.length);
            expect(session.anotherField).toHaveLength('also-redacted'.length);
            expect(session.customField).not.toBe('should-be-redacted');
            expect(session.anotherField).not.toBe('also-redacted');
        });

        it('should handle collection keys correctly', () => {
            const mockReport = {
                reportID: '123',
                type: 'expense',
                chatType: 'policyExpenseChat',
                stateNum: 1,
                statusNum: 0,
                reportName: 'Test Report',
                description: 'Test Description',
                ownerAccountID: 12345,
                customField: 'should-be-redacted',
            };

            const input = {
                [`${ONYXKEYS.COLLECTION.REPORT}123`]: mockReport,
            };
            const result = maskOnyxState(input);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}123`;
            const report = result[reportKey];

            if (!isRecord(report)) {
                throw new Error('Expected a report record in masked Onyx state');
            }

            expect(result).toMatchObject({
                [reportKey]: {
                    reportID: '123',
                    type: 'expense',
                    chatType: 'policyExpenseChat',
                    stateNum: 1,
                    statusNum: 0,
                },
            });
            expect(typeof report.reportName).toBe('string');
            expect(typeof report.description).toBe('string');
            expect(typeof report.customField).toBe('string');
            if (typeof report.reportName !== 'string' || typeof report.description !== 'string' || typeof report.customField !== 'string') {
                throw new Error('Expected masked report fields');
            }
            expect(report.reportName).toHaveLength('Test Report'.length);
            expect(report.description).toHaveLength('Test Description'.length);
            expect(report.customField).toHaveLength('should-be-redacted'.length);
            expect(report.reportName).not.toBe('Test Report');
            expect(report.description).not.toBe('Test Description');
            expect(report.customField).not.toBe('should-be-redacted');
        });

        it('should preserve the nextStep enum values while masking the actor email', () => {
            // Given a report with a nextStep whose messageKey, icon and etaKey are enum values the app translates and branches on
            const mockReport = {
                reportID: '123',
                nextStep: {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: 12345,
                    actorEmail: 'user@example.com',
                    requiredDepositCurrency: CONST.CURRENCY.USD,
                    eta: {
                        etaKey: CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK,
                        dateTime: '2024-01-05T23:59:59Z',
                    },
                },
            };

            // When the state is masked for export
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}123`;
            const result = maskOnyxState({[reportKey]: mockReport});
            const report = result[reportKey];

            if (!isRecord(report) || !isRecord(report.nextStep) || !isRecord(report.nextStep.eta)) {
                throw new Error('Expected a report record with a nextStep in masked Onyx state');
            }

            // Then the enum values, the actor account ID, the deposit currency and the ETA date survive intact, so the imported state still renders
            expect(report.nextStep).toMatchObject({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: 12345,
                requiredDepositCurrency: CONST.CURRENCY.USD,
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK,
                    dateTime: '2024-01-05T23:59:59Z',
                },
            });

            // Then the actor email is still masked, because it is personal data
            expect(typeof report.nextStep.actorEmail).toBe('string');
            if (typeof report.nextStep.actorEmail !== 'string') {
                throw new Error('Expected a masked actor email');
            }
            expect(report.nextStep.actorEmail).toHaveLength('user@example.com'.length);
            expect(report.nextStep.actorEmail).not.toBe('user@example.com');
        });

        it('should remove sensitive and transient keys from export', () => {
            const input = {
                session: mockSession,
                [ONYXKEYS.NVP_PRIVATE_PUSH_NOTIFICATION_ID]: 'sensitive-id',
                [ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID]: 'stripe-id',
                [ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN]: 'plaid-token',
                [ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED]: true,
                [ONYXKEYS.ONFIDO_TOKEN]: 'onfido-token',
            };
            const result = maskOnyxState(input);

            // Sensitive keys should be removed
            expect(result[ONYXKEYS.NVP_PRIVATE_PUSH_NOTIFICATION_ID]).toBeUndefined();
            expect(result[ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID]).toBeUndefined();
            expect(result[ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN]).toBeUndefined();
            expect(result[ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED]).toBeUndefined();
            expect(result[ONYXKEYS.ONFIDO_TOKEN]).toBeUndefined();

            // Session should still be present
            expect(result.session).toBeDefined();
        });

        it('should handle keys without export policies', () => {
            const input = {
                session: mockSession,
                unknownKey: {
                    field1: 'value1',
                    field2: 'value2',
                },
            };
            const result = maskOnyxState(input) as Record<string, unknown>;

            // Keys without policies should be left as-is
            expect(result.unknownKey).toEqual({
                field1: 'value1',
                field2: 'value2',
            });
        });
    });

    it('should mask policy vendor names while preserving the matching fields', () => {
        const vendorKey = `${ONYXKEYS.COLLECTION.POLICY_VENDORS}123`;
        const externalID = 'vendor-1';
        const input = {
            [vendorKey]: {
                [externalID]: {
                    externalID,
                    name: 'Acme Supplies',
                    enabled: true,
                    origin: 'quickbooksOnline',
                },
            },
        };

        const result = maskOnyxState(input);
        const vendors = result[vendorKey];
        if (!isRecord(vendors) || !isRecord(vendors[externalID])) {
            throw new Error('Expected policy vendors record');
        }

        expect(vendors[externalID]).toMatchObject({externalID, enabled: true, origin: 'quickbooksOnline'});
        expect(vendors[externalID].name).not.toBe('Acme Supplies');
    });

    it.each([true, false])('omits stored Insights explanations with fragile masking %s', (isMaskingFragileDataEnabled) => {
        // Given a cached explanation containing private spending details in both the query and answer
        const explanationKey = 'insightsExplanation_123';
        const explanation = {
            jsonQuery: JSON.stringify({explainPrompt: 'Explain spending at Private Merchant', accountID: 42}),
            response: 'Private Merchant spending increased by $500.',
            createdAt: '2024-01-01 00:00:00',
        };

        // When exporting with either masking setting
        const result = maskOnyxState({[explanationKey]: explanation}, isMaskingFragileDataEnabled);

        // Then the entire entry is excluded, including its query and answer
        expect(result).not.toHaveProperty(explanationKey);
    });

    it.each([true, false])('should keep a parked attachment edit out of the export verbatim, with fragile masking %s', (isMaskingFragileDataEnabled) => {
        // Given a parked edit holding the comment the author typed
        const draft = 'lunch receipt for the Tokyo trip';
        const reportActionID = '9876';
        const input = {
            [ONYXKEYS.DEFERRED_ATTACHMENT_EDITS]: {
                [reportActionID]: {
                    reportID: '1234',
                    textForNewComment: draft,
                    currentUserLogin: 'author@example.com',
                    currentUserAccountID: 42,
                    isOriginalReportArchived: false,
                },
            },
        };

        // When the state is exported, in either masking mode
        const exported = JSON.stringify(maskOnyxState(input, isMaskingFragileDataEnabled));

        // Then none of the text the author wrote survives, and the fields that only identify the parked edit are
        // still readable
        expect(exported).not.toContain(draft);
        expect(exported).not.toContain('author@example.com');
        expect(exported).toContain('"reportID":"1234"');
        expect(exported).toContain('"currentUserAccountID":42');
    });

    describe('full pass-through safe collection keys', () => {
        it('should pass through data as-is for safe collection keys', () => {
            const mockViolations = [
                {type: 'violation', name: 'missingCategory', data: {errorIndexes: []}},
                {type: 'warning', name: 'tagOutOfPolicy', data: {tagName: 'Department'}},
            ];

            const input = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}txn123`]: mockViolations,
            };
            const result = maskOnyxState(input) as Record<string, unknown>;

            // Safe collection key should pass through data unchanged
            expect(result[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}txn123`]).toEqual(mockViolations);
        });
    });

    describe('safe keys', () => {
        it('should pass through safe keys without any masking', () => {
            const input = {
                session: mockSession,
                [ONYXKEYS.IS_LOADING_APP]: true,
                [ONYXKEYS.NETWORK]: {isOffline: false},
                [ONYXKEYS.PREFERRED_THEME]: 'dark',
            };
            const result = maskOnyxState(input) as Record<string, unknown>;

            expect(result[ONYXKEYS.IS_LOADING_APP]).toBe(true);
            expect(result[ONYXKEYS.NETWORK]).toEqual({isOffline: false});
            expect(result[ONYXKEYS.PREFERRED_THEME]).toBe('dark');
        });

        it('should pass through safe keys even when masking is enabled', () => {
            const input = {
                session: mockSession,
                [ONYXKEYS.IS_LOADING_APP]: true,
                [ONYXKEYS.CURRENT_DATE]: '2024-06-15',
            };
            const result = maskOnyxState(input, true) as Record<string, unknown>;

            expect(result[ONYXKEYS.IS_LOADING_APP]).toBe(true);
            expect(result[ONYXKEYS.CURRENT_DATE]).toBe('2024-06-15');
        });
    });

    it('should mask session details by default', () => {
        const input = {session: mockSession};
        const result = maskOnyxState(input);
        const session = result.session;

        if (!isRecord(session)) {
            throw new Error('Expected a session record in masked Onyx state');
        }

        expect(typeof session.authToken).toBe('string');
        expect(typeof session.encryptedAuthToken).toBe('string');
        if (typeof session.authToken !== 'string' || typeof session.encryptedAuthToken !== 'string') {
            throw new Error('Expected masked session tokens');
        }
        expect(session.authToken).toHaveLength('sensitive-auth-token'.length);
        expect(session.encryptedAuthToken).toHaveLength('sensitive-encrypted-token'.length);
        expect(session.authToken).not.toBe('sensitive-auth-token');
        expect(session.encryptedAuthToken).not.toBe('sensitive-encrypted-token');
    });

    it('should not mask fragile data when isMaskingFragileDataEnabled is false', () => {
        const input = {
            session: mockSession,
        };
        const result = maskOnyxState(input);
        const session = result.session;

        if (!isRecord(session)) {
            throw new Error('Expected a session record in masked Onyx state');
        }

        expect(result).toMatchObject({
            session: {
                email: 'user@example.com',
            },
        });
        expect(typeof session.authToken).toBe('string');
        expect(typeof session.encryptedAuthToken).toBe('string');
        if (typeof session.authToken !== 'string' || typeof session.encryptedAuthToken !== 'string') {
            throw new Error('Expected masked session tokens');
        }
        expect(session.authToken).toHaveLength('sensitive-auth-token'.length);
        expect(session.encryptedAuthToken).toHaveLength('sensitive-encrypted-token'.length);
        expect(session.authToken).not.toBe('sensitive-auth-token');
        expect(session.encryptedAuthToken).not.toBe('sensitive-encrypted-token');
    });

    it('should mask fragile data when isMaskingFragileDataEnabled is true', () => {
        const input = {
            session: mockSession,
        };
        const result = maskOnyxState(input, true);
        const session = result.session;

        if (!isRecord(session)) {
            throw new Error('Expected a session record in masked Onyx state');
        }

        expect(typeof session.authToken).toBe('string');
        expect(typeof session.encryptedAuthToken).toBe('string');
        if (typeof session.authToken !== 'string' || typeof session.encryptedAuthToken !== 'string') {
            throw new Error('Expected masked session tokens');
        }
        expect(session.authToken).toHaveLength('sensitive-auth-token'.length);
        expect(session.encryptedAuthToken).toHaveLength('sensitive-encrypted-token'.length);
        expect(session.authToken).not.toBe('sensitive-auth-token');
        expect(session.encryptedAuthToken).not.toBe('sensitive-encrypted-token');
    });

    it('should mask emails as a string value in property with a random email', () => {
        const input = {
            session: mockSession,
        };

        const result = maskOnyxState(input);

        if (!isRecord(result.session) || typeof result.session.email !== 'string') {
            throw new Error('Expected a masked session email');
        }
        expect(result.session.email).toMatch(emailRegex);
    });

    it('should mask array of emails with random emails', () => {
        const input = {
            session: mockSession,
            emails: ['user@example.com', 'user2@example.com'],
        };

        const result = maskOnyxState(input, true);

        expect(Array.isArray(result.emails)).toBe(true);
        if (!Array.isArray(result.emails)) {
            return;
        }
        expect(result.emails).toHaveLength(2);
        for (const email of result.emails) {
            expect(typeof email).toBe('string');
            if (typeof email === 'string') {
                expect(email).toMatch(emailRegex);
            }
        }
    });

    it('should mask emails in keys of objects', () => {
        const input = {
            // eslint-disable-next-line @typescript-eslint/naming-convention
            'user@example.com': 'value',
            session: mockSession,
        };

        const result = maskOnyxState(input, true);

        expect(Object.keys(result).at(0)).toMatch(emailRegex);
    });

    it('should mask emails that are part of a string', () => {
        const input = {
            session: mockSession,
            emailString: 'user@example.com is a test string',
        };

        const result = maskOnyxState(input, true);
        expect(typeof result.emailString).toBe('string');
        if (typeof result.emailString === 'string') {
            expect(result.emailString).not.toContain('user@example.com');
        }
    });

    it('should mask keys that are in the fixed list', () => {
        const input = {
            session: mockSession,
            edits: ['hey', 'hi'],
            lastMessageHtml: 'hey',
        };

        const result = maskOnyxState(input, true);

        expect(result).toMatchObject({edits: ['***', '***']});
        expect(typeof result.lastMessageHtml).toBe('string');
        if (typeof result.lastMessageHtml === 'string') {
            expect(result.lastMessageHtml).not.toBe(input.lastMessageHtml);
        }
    });

    it('should mask identity and credential fields saved in form drafts', () => {
        // Given wallet, bank account, Travel and accounting setup data that hold SSNs, dates of birth, tax IDs, credentials and the name a bank holds an account under, including a beneficial owner's fields, which are keyed by owner ID
        const sensitiveValues = [
            '123456789',
            '1985-04-12',
            '6789',
            '1990-01-31',
            '4321',
            '98-7654321',
            '11-2233445',
            '55-6677889',
            'IntacctPassword',
            'NetSuiteTokenSecret',
            'Jonathan Smith',
        ];
        const {PREFIX, DOB, SSN_LAST_4} = CONST.BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;
        const ownerID = '6f1c2b3a-1234-4bcd-9e8f-000000000001';
        const input = {
            session: mockSession,
            [ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS_DRAFT]: {ssn: '123456789', dob: '1985-04-12'},
            [ONYXKEYS.TRAVEL_PROVISIONING]: {taxID: '98-7654321'},
            [ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT]: {
                ssnLast4: '6789',
                companyTaxID: '11-2233445',
                taxIDEINNumber: '55-6677889',
                [`${PREFIX}_${ownerID}_${DOB}`]: '1990-01-31',
                [`${PREFIX}_${ownerID}_${SSN_LAST_4}`]: '4321',
                beneficialOwnerKeys: [ownerID],
            },
            [ONYXKEYS.FORMS.SAGE_INTACCT_CREDENTIALS_FORM_DRAFT]: {password: 'IntacctPassword'},
            [ONYXKEYS.FORMS.NETSUITE_TOKEN_INPUT_FORM_DRAFT]: {netSuiteTokenSecret: 'NetSuiteTokenSecret'},
            [ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM]: {
                verificationOfPayee: {status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: 'Jonathan Smith', canConfirm: true},
            },
        };

        // When the state is exported with masking on
        const serialized = JSON.stringify(maskOnyxState(input, true));

        // Then none of those values appear in the export, so a file shared with support can't leak them
        for (const sensitiveValue of sensitiveValues) {
            expect(serialized).not.toContain(sensitiveValue);
        }
    });

    it('should mask the token and secret field names that server logs redact', () => {
        // Given Plaid, OAuth and NetSuite credentials stored under the same field names the Web-Expensify log redaction covers
        const fieldNames = [
            'access_token',
            'accessSecret',
            'accessToken',
            'accessTokenSecret',
            'asset_report_token',
            'assetReportToken',
            'client_secret',
            'netSuiteTokenID',
            'oldAccessToken',
            'oldAssetReportToken',
            'plaidAccessToken',
            'plaidAssetReportToken',
            'public_token',
            'publicToken',
            'refresh_token',
            'refreshToken',
            'secret',
            'tokenID',
            'tokenSecret',
        ];
        const credentials = Object.fromEntries(fieldNames.map((fieldName) => [fieldName, `${fieldName}-live-value`]));
        const input = {
            session: mockSession,
            [ONYXKEYS.PLAID_DATA]: credentials,
        };

        // When the state is exported with masking on
        const serialized = JSON.stringify(maskOnyxState(input, true));

        // Then none of the credential values appear in the export, so the export redacts at least what the server logs do
        for (const credentialValue of Object.values(credentials)) {
            expect(serialized).not.toContain(credentialValue);
        }
    });

    it.each([
        ['masking enabled', true],
        ['masking disabled', false],
    ])('should mask delegate credentials held under hybridApp with %s', (_label, isMaskingEnabled) => {
        // Given a hybridApp key holding live OldDot delegate credentials in delegateAccessData
        const credentialValues = ['live-olddot-auth-token', 'live-olddot-encrypted-token', 'auto-generated-login', 'auto-generated-password', 'delegate@example.com'];
        const input = {
            session: mockSession,
            [ONYXKEYS.HYBRID_APP]: {
                isSingleNewDotEntry: true,
                delegateAccessData: {
                    isDelegateAccess: true,
                    oldDotCurrentAuthToken: 'live-olddot-auth-token',
                    oldDotCurrentEncryptedAuthToken: 'live-olddot-encrypted-token',
                    oldDotAutoGeneratedLogin: 'auto-generated-login',
                    oldDotAutoGeneratedPassword: 'auto-generated-password',
                    oldDotCurrentUserEmail: 'delegate@example.com',
                },
            },
        };

        // When the state is exported (the export rule applies regardless of the masking toggle)
        const serialized = JSON.stringify(maskOnyxState(input, isMaskingEnabled));

        // Then none of the credential values may appear verbatim anywhere in the export
        for (const credentialValue of credentialValues) {
            expect(serialized).not.toContain(credentialValue);
        }
    });
});

// These tests check that every Onyx key is sorted into a bucket and that no key lands in two of them.
// They can't tell you whether a key belongs in the bucket it's in, since nothing here knows what fields
// a key actually holds. Deciding a key is safe is still a judgment call, and the denylist test below is
// the only place we check it.
describe('Onyx key export coverage', () => {
    it('every ONYXKEYS value (top-level + collection) must be in one of the four buckets', () => {
        // Top-level keys are the string values, so skip the nested objects like COLLECTION and FORMS
        const allTopLevelKeys: string[] = (Object.values(ONYXKEYS) as unknown[]).filter((v): v is string => typeof v === 'string');

        const allCollectionKeys: string[] = Object.values(ONYXKEYS.COLLECTION);

        // onyxKeysToMaskFragileData is written out by hand rather than derived from ONYXKEYS. That's what
        // makes this test useful: a brand new key won't be in any bucket until someone puts it in one.
        const removeKeys = Array.from(onyxKeysToRemove).filter((key): key is Extract<typeof key, string> => typeof key === 'string');
        const coveredKeys = new Set<string>([...Object.keys(ONYX_KEY_EXPORT_RULES), ...removeKeys, ...collectionKeysToRemove, ...safeOnyxKeys, ...onyxKeysToMaskFragileData]);

        const uncoveredTopLevel = allTopLevelKeys.filter((key) => !coveredKeys.has(key));
        const uncoveredCollection = allCollectionKeys.filter((key) => !coveredKeys.has(key));

        expect(uncoveredTopLevel).toEqual([]);
        expect(uncoveredCollection).toEqual([]);
    });

    it('FORMS keys should not need individual export rules (handled by maskFragileData fallback)', () => {
        // A few forms reuse a top-level key's string value (personalBankAccount, reimbursementAccount,
        // walletAdditionalDetails, assignCard). Those rules belong to the top-level key, not the form,
        // so leave them out before checking.
        const topLevelValues = new Set<string>((Object.values(ONYXKEYS) as unknown[]).filter((v): v is string => typeof v === 'string'));

        const formOnlyValues = Object.values(ONYXKEYS.FORMS).filter((v) => !topLevelValues.has(v));
        const rulesKeys = new Set(Object.keys(ONYX_KEY_EXPORT_RULES));

        for (const formKey of formOnlyValues) {
            expect(rulesKeys.has(formKey)).toBe(false);
        }
    });

    it('DERIVED keys should all be in onyxKeysToRemove', () => {
        const derivedValues = Object.values(ONYXKEYS.DERIVED);
        for (const derivedKey of derivedValues) {
            expect(onyxKeysToRemove.has(derivedKey)).toBe(true);
        }
    });

    it('known-sensitive keys must never be classified as safe', () => {
        // Anything in safeOnyxKeys is exported with no masking at all. Every key below carries
        // credentials, tokens, banking data or personal details, so none of them may ever end up
        // there. Add to this list when a new sensitive key shows up.
        const knownSensitiveKeys: string[] = [
            ONYXKEYS.SESSION,
            ONYXKEYS.STASHED_SESSION,
            ONYXKEYS.CREDENTIALS,
            ONYXKEYS.STASHED_CREDENTIALS,
            ONYXKEYS.ACCOUNT,
            ONYXKEYS.PRESERVED_USER_SESSION,
            ONYXKEYS.PRESERVED_ACCOUNT,
            ONYXKEYS.HYBRID_APP,
            ONYXKEYS.PERSONAL_DETAILS_LIST,
            ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
            ONYXKEYS.LOGINS,
            ONYXKEYS.PLAID_DATA,
            ONYXKEYS.FUND_LIST,
            ONYXKEYS.BANK_ACCOUNT_LIST,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.USER_WALLET,
            ONYXKEYS.PERSONAL_BANK_ACCOUNT,
            ONYXKEYS.REIMBURSEMENT_ACCOUNT,
            ONYXKEYS.MAPBOX_ACCESS_TOKEN,
            ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID,
            ONYXKEYS.NVP_PRIVATE_PUSH_NOTIFICATION_ID,
            ONYXKEYS.NVP_WHATSAPP_PHONES,
            ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN,
            ONYXKEYS.ONFIDO_TOKEN,
            ONYXKEYS.ONFIDO_APPLICANT_ID,
            ONYXKEYS.COLLECTION.BANK_ACCOUNT_SHARE_DETAILS,
            ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
            ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING,
            ONYXKEYS.COLLECTION.DOMAIN_ERRORS,
            ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD,
            ONYXKEYS.WALLET_TERMS,
            ONYXKEYS.VALIDATE_ACTION_CODE,
            ONYXKEYS.NVP_INTRO_SELECTED,
        ];

        for (const sensitiveKey of knownSensitiveKeys) {
            expect(safeOnyxKeys.has(sensitiveKey)).toBe(false);
        }
    });

    it('session token field names must be in keysToMask so the maskFragileData fallback can never pass them through', () => {
        // maskFragileData exports any field name it does not recognize verbatim. Keys that reach it and hold a
        // session-token field rely on keysToMask to catch the secret, so these generic field names must stay
        // listed as a backstop even though the keys that carry them today have their own export rules.
        const credentialFieldNames = ['authToken', 'encryptedAuthToken', 'supportAuthToken'];

        for (const fieldName of credentialFieldNames) {
            expect(keysToMask.has(fieldName)).toBe(true);
        }
    });

    it('masks the Google OPC, server session and provisioning token of a queued CreateDigitalWallet request and its response', () => {
        // Given a persisted wallet request and an ongoing one that carries the provisioning response data
        const input = {
            [ONYXKEYS.PERSISTED_REQUESTS]: [
                {command: 'CreateDigitalWallet', data: {cardID: 1, serverSessionID: 'session-id'}, successData: [{value: {googleOpaquePaymentCard: 'google-opaque'}}]},
            ],
            [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: {
                command: 'CreateDigitalWallet',
                data: {serverSessionID: 'session-id', walletProvisioningToken: 'provisioning-token'},
                response: {googleOpaquePaymentCard: 'google-opaque', opaquePaymentCard: 'opaque'},
            },
        };

        // When the state is exported with masking enabled
        const result = JSON.stringify(maskOnyxState(input, true));

        // Then none of the secrets reach the export
        expect(result).not.toContain('google-opaque');
        expect(result).not.toContain('session-id');
        expect(result).not.toContain('provisioning-token');
        expect(result).not.toContain('"opaque"');
    });

    it('no key should appear in multiple buckets', () => {
        const rulesKeys = Object.keys(ONYX_KEY_EXPORT_RULES);
        const removeKeys = new Set<string>([...Array.from(onyxKeysToRemove).filter((key): key is Extract<typeof key, string> => typeof key === 'string'), ...collectionKeysToRemove]);
        for (const key of rulesKeys) {
            expect(safeOnyxKeys.has(key)).toBe(false);
            expect(removeKeys.has(key)).toBe(false);
            expect(onyxKeysToMaskFragileData.has(key)).toBe(false);
        }
        for (const key of safeOnyxKeys) {
            expect(removeKeys.has(key)).toBe(false);
            expect(onyxKeysToMaskFragileData.has(key)).toBe(false);
        }
        for (const key of removeKeys) {
            expect(onyxKeysToMaskFragileData.has(key)).toBe(false);
        }
    });

    it('removes RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH collection members with masking enabled and disabled', () => {
        // Given an Onyx state with a RAM-only company card number search entry
        const key = `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH}testWorkspace` as const;
        const input = {[key]: {resultsQuery: '4111111111111111', matchedEncryptedNumbers: ['abc']}};

        // When maskOnyxState runs with masking enabled
        const maskedOn = maskOnyxState(input, true) as Record<string, unknown>;
        // Then the collection key is removed
        expect(maskedOn[key]).toBeUndefined();

        // When maskOnyxState runs with masking disabled
        const maskedOff = maskOnyxState(input, false) as Record<string, unknown>;
        // Then the collection key is still removed
        expect(maskedOff[key]).toBeUndefined();
    });
});

describe('integration credentials in the persisted request queue', () => {
    it.each([
        ['apiKey', 'RILLET_SECRET_KEY'],
        ['apiSecret', 'EXAMPLE_API_SECRET'],
        ['clientSecret', 'BC_CLIENT_SECRET'],
        ['privateKey', 'EXAMPLE_PRIVATE_KEY'],
    ])('masks %s on a queued request', (fieldName, secret) => {
        // Given a connect request that is still waiting in the offline queue
        const input = {
            [ONYXKEYS.PERSISTED_REQUESTS]: [{command: 'ConnectPolicyToIntegration', data: {policyID: '1234', [fieldName]: secret}}],
        };

        // When the state is exported with masking on
        const exported = JSON.stringify(maskOnyxState(input, true));

        // Then the credential does not appear in the export
        expect(exported).not.toContain(secret);
    });
});

describe('access codes and sign-in tokens in the persisted request queue', () => {
    it.each([
        ['secureKey', 'JoinReportViaSecureLink'],
        ['twoFactorAuthCode', 'DisableTwoFactorAuth'],
        ['idToken', 'SignInWithApple'],
        ['token', 'SignInWithGoogle'],
    ])('masks %s on a queued and an ongoing %s request', (fieldName, command) => {
        // Given the same request waiting in the queue and being sent, since the app stores those two under separate keys
        const input = {
            [ONYXKEYS.PERSISTED_REQUESTS]: [{command, data: {[fieldName]: 'queued-secret'}}],
            [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: {command, data: {[fieldName]: 'ongoing-secret'}},
        };

        // When the state is exported with masking on
        const exported = JSON.stringify(maskOnyxState(input, true));

        // Then neither value appears in the export, because anyone who gets the file could use it
        expect(exported).not.toContain('queued-secret');
        expect(exported).not.toContain('ongoing-secret');
    });
});

describe('Onyx key export bucket ordering', () => {
    // The buckets are written as ONYXKEYS.X references and kept in order of that name, not of the string it
    // resolves to. BETAS is listed before BETA_CONFIGURATION even though their values sort the other way
    // round, so comparing the values would flag correct code. A Set only remembers the values, so map each
    // one back to the name it was written as before checking the order.
    const nameByValue = new Map<string, string>();
    for (const [name, value] of Object.entries(ONYXKEYS)) {
        if (typeof value !== 'string') {
            continue;
        }
        nameByValue.set(value, name);
    }
    for (const [name, value] of Object.entries(ONYXKEYS.COLLECTION)) {
        nameByValue.set(value, `COLLECTION.${name}`);
    }

    it.each([
        ['safeOnyxKeys', safeOnyxKeys],
        ['onyxKeysToMaskFragileData', onyxKeysToMaskFragileData],
    ])('%s should list its keys alphabetically', (_bucketName, bucket) => {
        // A Set keeps insertion order, so this is the order the keys appear in the source
        const names = Array.from(bucket).map((value) => nameByValue.get(value) ?? value);

        expect(names).toEqual([...names].sort());
    });

    it('keysToMask should list its field names alphabetically', () => {
        const fieldNames = Array.from(keysToMask);

        expect(fieldNames).toEqual([...fieldNames].sort());
    });
});
