import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import * as API from '@libs/API';
import type {
    AddAdminToDomainParams,
    AddMemberToDomainParams,
    ApproveDomainAccountMergeRequestParams,
    ChangeDomainSecurityGroupParams,
    CreateDomainSecurityGroupParams,
    DeclineDomainAdminshipRequestParams,
    DeleteDomainMemberParams,
    DeleteDomainParams,
    DeleteDomainSecurityGroupParams,
    DenyDomainAccountMergeRequestParams,
    RemoveDomainAdminParams,
    RequestDomainAdminshipParams,
    ResetDomainMemberTwoFactorAuthParams,
    RevokeDomainMemberSessionsParams,
    SetDefaultDomainSecurityGroupParams,
    SetTechnicalContactEmailParams,
    SetTwoFactorAuthExemptEmailForDomainParams,
    SetVacationDelegateParams,
    ToggleConsolidatedDomainBillingParams,
    ToggleTwoFactorAuthRequiredForDomainParams,
    UpdateDomainSecurityGroupParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {USER_AVATARS} from '@libs/Avatars/UserAvatarCatalog';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import Growl from '@libs/Growl';
import Log from '@libs/Log';
import buildDownloadFormData from '@libs/Network/buildDownloadFormData';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {getIsOffline} from '@libs/NetworkState';
import {buildPersonalDetailsUpdate} from '@libs/PersonalDetailsUtils';
import type {PersonalDetailsOnyxUpdate} from '@libs/PersonalDetailsUtils';
import {getDefaultAvatarName} from '@libs/UserAvatarUtils';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain, DomainSecurityGroup, UserSecurityGroupData} from '@src/types/onyx';
import type {SecurityGroupKey} from '@src/types/onyx/Domain';
import type {DomainSecurityGroupErrors} from '@src/types/onyx/DomainErrors';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type {BaseVacationDelegate} from '@src/types/onyx/VacationDelegate';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type PrefixedRecord from '@src/types/utils/PrefixedRecord';

import type {NullishDeep, OnyxMergeInput, OnyxUpdate} from 'react-native-onyx';

import {Num} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type {ScimTokenWithState} from './ScimToken/ScimTokenUtils';

import {ScimTokenState} from './ScimToken/ScimTokenUtils';
import {finishSigningOutOnAllDevices} from './Session';

/**
 * Fetches a validation code that the user is supposed to put in the domain's DNS records to verify it
 */
function getDomainValidationCode(accountID: number, domainName: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isValidateCodeLoading: true, validateCodeError: null},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isValidateCodeLoading: null},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {
                isValidateCodeLoading: null,
                validateCodeError: getMicroSecondOnyxErrorWithTranslationKey('domain.verifyDomain.codeFetchError'),
            },
        },
    ];

    API.read(READ_COMMANDS.GET_DOMAIN_VALIDATE_CODE, {domainName}, {optimisticData, successData, failureData});
}

/**
 * Checks if the validation code is present in the domain's DNS records to mark the domain as validated and the user as a verified admin
 */
function validateDomain(accountID: number, domainName: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isValidationPending: true, domainValidationError: null, hasValidationSucceeded: null},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isValidationPending: null, hasValidationSucceeded: true},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {
                isValidationPending: null,
                domainValidationError: getMicroSecondOnyxErrorWithTranslationKey('domain.verifyDomain.genericError'),
            },
        },
    ];

    API.write(WRITE_COMMANDS.VALIDATE_DOMAIN, {domainName}, {optimisticData, successData, failureData});
}

/**
 * For resetting domain validation errors when opening the verification flow
 * Resets the errors only on the client's side, no server call is performed
 */
function resetDomainValidationError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`, {domainValidationError: null});
}

/**
 * Fetches the latest domain data from the server,
 * when accessing the domain initial page
 */
function openDomainPage(domainAccountID: number) {
    const key = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoadingMembers: true}}];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoadingMembers: false}}];

    API.read(READ_COMMANDS.OPEN_DOMAIN_PAGE, {domainAccountID}, {optimisticData, successData: finallyData, failureData: finallyData});
}

/**
 * Sets SAML identity provider metadata for a domain
 */
function setSamlIdentity(accountID: number, domainName: string, metaIdentity: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SAML_METADATA | typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SAML_METADATA}${accountID}`,
            value: {
                samlMetadataError: null,
                metaIdentity,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {
                samlRequiredError: null,
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SAML_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SAML_METADATA}${accountID}`,
            value: {
                samlMetadataError: getMicroSecondOnyxErrorWithTranslationKey('domain.samlConfigurationDetails.setMetadataGenericError'),
            },
        },
    ];

    API.write(WRITE_COMMANDS.SET_SAML_IDENTITY, {domainName, metaIdentity}, {optimisticData, failureData});
}

/**
 * Fetches the domain's SAML metadata
 */
function getSamlSettings(accountID: number, domainName: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SAML_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SAML_METADATA}${accountID}`,
            value: {
                isLoading: true,
                samlMetadataError: null,
                errors: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SAML_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SAML_METADATA}${accountID}`,
            value: {
                isLoading: null,
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SAML_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SAML_METADATA}${accountID}`,
            value: {
                isLoading: null,
                errors: getMicroSecondOnyxErrorWithTranslationKey('domain.samlConfigurationDetails.fetchError'),
            },
        },
    ];

    API.read(READ_COMMANDS.GET_SAML_SETTINGS, {domainName}, {optimisticData, successData, failureData});
}

/**
 * Sets whether logging in via SAML is enabled for the domain
 */
function setSamlEnabled({enabled, accountID, domainName}: {enabled: boolean; accountID: number; domainName: string}) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${accountID}`,
            value: {
                settings: {
                    samlEnabled: enabled,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {
                isSamlEnabledLoading: true,
                samlEnabledError: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isSamlEnabledLoading: null},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {
                isSamlEnabledLoading: null,
                samlEnabledError: getMicroSecondOnyxErrorWithTranslationKey('domain.samlLogin.enableError'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${accountID}`,
            value: {
                settings: {
                    samlEnabled: !enabled,
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.UPDATE_SAML_ENABLED, {enabled, domainName}, {optimisticData, successData, failureData});
}

/**
 * For dismissing SAML enabled errors
 * Resets the errors only on the client's side, no server call is performed
 */
function resetSamlEnabledError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`, {samlEnabledError: null});
}

/**
 * Sets whether logging in via SAML is required for the domain
 */
function setSamlRequired({required, accountID, domainName, metaIdentity}: {required: boolean; accountID: number; domainName: string; metaIdentity: string | undefined}) {
    if (required && !metaIdentity) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`, {samlRequiredError: getMicroSecondOnyxErrorWithTranslationKey('domain.samlLogin.requireWithEmptyMetadataError')});
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${accountID}`,
            value: {
                settings: {
                    samlRequired: required,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {
                isSamlRequiredLoading: true,
                samlRequiredError: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isSamlRequiredLoading: null},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`,
            value: {isSamlRequiredLoading: null},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${accountID}`,
            value: {
                settings: {
                    samlRequired: !required,
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.UPDATE_SAML_REQUIRED, {enabled: required, domainName}, {optimisticData, successData, failureData});
}

/**
 * For dismissing SAML required errors
 * Resets the errors only on the client's side, no server call is performed
 */
function resetSamlRequiredError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`, {samlRequiredError: null});
}

/**
 * Fetches the decrypted Okta SCIM token for the domain
 */
async function getScimToken(domainName: string): Promise<ScimTokenWithState> {
    const genericError = "Couldn't fetch SCIM token";

    try {
        // eslint-disable-next-line rulesdir/no-api-side-effects-method -- we cannot store the token in onyx for security reasons
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_SCIM_TOKEN, {domain: domainName});

        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            return {
                state: ScimTokenState.ERROR,
                error: response?.message ? response.message : genericError,
            };
        }

        if (!('SCIMToken' in response) || typeof response.SCIMToken !== 'string') {
            return {state: ScimTokenState.ERROR, error: genericError};
        }

        return {
            state: ScimTokenState.VALUE,
            value: response.SCIMToken,
        };
    } catch (error) {
        return {
            state: ScimTokenState.ERROR,
            error: genericError,
        };
    }
}

/**
 * Sends request for claiming a domain.
 *
 * When the domain is already taken the request fails with a generic error and the BE attaches `domainAccountID` of the existing
 * domain plus a minimal `domain_<accountID>` entry, which is what the add domain page keys the "domain already exists" flow off.
 */
function createDomain(domainName: string, domainKeysBeforeCreation?: ReadonlySet<string>) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.CREATE_DOMAIN_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.CREATE_DOMAIN_FORM,
            value: {hasCreationSucceeded: null, isLoading: true, errors: null, domainAccountID: null},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.CREATE_DOMAIN_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.CREATE_DOMAIN_FORM,
            value: {hasCreationSucceeded: true, isLoading: null},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.CREATE_DOMAIN_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.CREATE_DOMAIN_FORM,
            value: {isLoading: null, domainKeysBeforeCreation: domainKeysBeforeCreation ? [...domainKeysBeforeCreation] : null},
        },
    ];

    API.write(WRITE_COMMANDS.CREATE_DOMAIN, {domainName}, {optimisticData, successData, failureData});
}

/**
 * For resetting createDomain form data
 * Resets it only on the client's side, no server call is performed
 */
function resetCreateDomainForm() {
    Onyx.merge(ONYXKEYS.FORMS.CREATE_DOMAIN_FORM, null);
}

/**
 * Surfaces an inline error on the create-domain form when the domain already exists AND the current user already has access to it.
 * Clearing the accountID also stops the navigation effect on the add domain page from re-firing. No server call is performed.
 */
function setCreateDomainAlreadyHaveAccessError() {
    Onyx.merge(ONYXKEYS.FORMS.CREATE_DOMAIN_FORM, {
        domainAccountID: null,
        errors: getMicroSecondOnyxErrorWithTranslationKey('domain.addDomain.alreadyHaveAccessError'),
    });
}

/** Clears the domain account ID so the hidden backend error can be displayed. No server call is performed. */
function clearCreateDomainAccountID() {
    Onyx.merge(ONYXKEYS.FORMS.CREATE_DOMAIN_FORM, {domainAccountID: null});
}

/**
 * Drops the domain entry that came with the failure, keeping a domain the user has no access to out of the domains list.
 * An adminship request the user already sent for that domain is the one piece of state that outlives the failure, so it is kept on
 * its own - the entry then carries no accountID or email and stays invisible in the list. No server call is performed.
 */
function clearDomainFromFailedCreation(domainAccountID: number, adminRequesters?: Domain['domain_adminRequesters']) {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    return Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, isEmptyObject(adminRequesters) ? null : {domain_adminRequesters: adminRequesters});
}

/** Clears a response-only domain after the add-domain page has already unmounted, then removes its persisted failure context. */
function clearStaleDomainFromFailedCreation(domainAccountID: number, adminRequesters?: Domain['domain_adminRequesters']) {
    clearDomainFromFailedCreation(domainAccountID, adminRequesters).then(() => {
        Onyx.merge(ONYXKEYS.FORMS.CREATE_DOMAIN_FORM, {domainAccountID: null, domainKeysBeforeCreation: null});
    });
}

function setPrimaryContact(domainAccountID: number, newTechnicalContactEmail: string, currentTechnicalContactEmail?: string) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    technicalContactEmail: newTechnicalContactEmail,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                technicalContactEmail: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                technicalContactEmailErrors: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                technicalContactEmail: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                technicalContactEmailErrors: null,
            },
        },
    ];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    technicalContactEmail: currentTechnicalContactEmail,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                technicalContactEmailErrors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.setPrimaryContactError'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                technicalContactEmail: null,
            },
        },
    ];

    const params: SetTechnicalContactEmailParams = {
        domainAccountID,
        technicalContactEmail: newTechnicalContactEmail,
    };

    API.write(WRITE_COMMANDS.SET_TECHNICAL_CONTACT_EMAIL, params, {optimisticData, successData, failureData});
}

function clearSetPrimaryContactError(domainAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        technicalContactEmailErrors: null,
    });
}

/**
 * Requests adminship of a domain that's already claimed by someone else.
 *
 * @param isTransientDomainEntry whether the domain entry only exists to carry this flow (the user has no access to it), so a failed
 * request must drop the whole entry instead of just the requester, otherwise an empty entry lingers in the domains collection.
 */
function requestDomainAdminship(domainAccountID: number, currentUserAccountID: number, isTransientDomainEntry: boolean) {
    const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
    const domainPendingActionsKey = `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}` as const;
    const domainErrorsKey = `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: domainKey,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                domain_adminRequesters: {[currentUserAccountID]: 'read'},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: domainPendingActionsKey,
            value: {requestAdminship: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: domainErrorsKey,
            value: {requestAdminshipError: null},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: domainPendingActionsKey,
            value: {requestAdminship: null},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        isTransientDomainEntry
            ? {onyxMethod: Onyx.METHOD.SET, key: domainKey, value: null}
            : {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: domainKey,
                  value: {
                      // eslint-disable-next-line @typescript-eslint/naming-convention
                      domain_adminRequesters: {[currentUserAccountID]: null},
                  },
              },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: domainPendingActionsKey,
            value: {requestAdminship: null},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: domainErrorsKey,
            value: {requestAdminshipError: getMicroSecondOnyxErrorWithTranslationKey('domain.requestAccessError')},
        },
    ];

    const params: RequestDomainAdminshipParams = {domainAccountID};

    API.write(WRITE_COMMANDS.REQUEST_DOMAIN_ADMINSHIP, params, {optimisticData, successData, failureData});
}

/**
 * Clears a failed adminship request's error so a future visit to this flow doesn't show a stale error from a previous attempt.
 * Resets it only on the client's side, no server call is performed
 */
function clearRequestAdminshipError(domainAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        requestAdminshipError: null,
    });
}

function toggleConsolidatedDomainBilling(domainAccountID: number, domainName: string, useTechnicalContactBillingCard: boolean) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    useTechnicalContactBillingCard,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                useTechnicalContactBillingCard: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                useTechnicalContactBillingCardErrors: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                useTechnicalContactBillingCard: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                useTechnicalContactBillingCardErrors: null,
            },
        },
    ];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    useTechnicalContactBillingCard: !useTechnicalContactBillingCard,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                useTechnicalContactBillingCardErrors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.consolidatedDomainBillingError'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                useTechnicalContactBillingCard: null,
            },
        },
    ];

    const params: ToggleConsolidatedDomainBillingParams = {
        domainAccountID,
        domainName,
        enabled: useTechnicalContactBillingCard,
    };

    API.write(WRITE_COMMANDS.TOGGLE_CONSOLIDATED_DOMAIN_BILLING, params, {optimisticData, failureData, successData});
}

function clearToggleConsolidatedDomainBillingErrors(domainAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        useTechnicalContactBillingCardErrors: null,
    });
}

/**
 * Drops the optimistic adminship grant, which is keyed by accountID while the backend keys its own entry by index.
 * It has to go once the request settles: left behind, it outlives a later revoke - which only removes the backend's
 * key - and keeps reporting the member as an admin.
 */
function clearOptimisticAdminPermission(domainAccountID: number, accountID: number): OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN> {
    return {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
        value: {
            [`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${accountID}`]: null,
        },
    };
}

function addAdminToDomain(domainAccountID: number, accountID: number, targetEmail: string, domainName: string, isOptimisticAccount: boolean) {
    const PERMISSION_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${accountID}`;

    const optimisticData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.DOMAIN
              | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
              | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
              | typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS
          >
        | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [PERMISSION_KEY]: accountID,
            } as PrefixedRecord<typeof CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX, number>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminErrors: {
                    [accountID]: {
                        errors: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: 'admins', id: String(accountID)},
        },
    ];

    if (isOptimisticAccount) {
        optimisticData.push(
            buildPersonalDetailsUpdate({
                [accountID]: {
                    accountID,
                    login: targetEmail,
                    displayName: targetEmail,
                    isOptimisticPersonalDetail: true,
                },
            }),
        );
    }

    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminErrors: {
                    [accountID]: {
                        errors: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: null,
                },
            },
        },
        clearOptimisticAdminPermission(domainAccountID, accountID),
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminErrors: {
                    [accountID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.addAdminError'),
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: null, id: null},
        },
    ];

    if (isOptimisticAccount) {
        successData.push(buildPersonalDetailsUpdate({[accountID]: null}));
    }

    const params: AddAdminToDomainParams = {
        domainName,
        targetEmail,
    };

    API.write(WRITE_COMMANDS.ADD_DOMAIN_ADMIN, params, {optimisticData, successData, failureData});
}

/**
 * Approves a pending domain adminship request, granting the requester admin access.
 */
function approveDomainAdminshipRequest(domainAccountID: number, accountID: number, targetEmail: string, domainName: string) {
    const PERMISSION_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${accountID}`;

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.DOMAIN
            | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [PERMISSION_KEY]: accountID,
            } as PrefixedRecord<typeof CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX, number>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                domain_adminRequesters: {[accountID]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminErrors: {
                    [accountID]: {
                        errors: null,
                    },
                },
                adminshipRequesterErrors: {
                    [accountID]: {
                        errors: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: 'admins', id: String(accountID)},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminErrors: {
                    [accountID]: {
                        errors: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: null,
                },
            },
        },
        clearOptimisticAdminPermission(domainAccountID, accountID),
    ];

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.DOMAIN
            | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS
        >
    > = [
        clearOptimisticAdminPermission(domainAccountID, accountID),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                domain_adminRequesters: {[accountID]: 'read'},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminshipRequesterErrors: {
                    [accountID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.approveRequestError'),
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: null, id: null},
        },
    ];

    const params: AddAdminToDomainParams = {
        domainName,
        targetEmail,
        domainAccountID,
    };

    API.write(WRITE_COMMANDS.ADD_DOMAIN_ADMIN, params, {optimisticData, successData, failureData});
}

/**
 * Removes an error and pending actions after trying to add admin
 */
function clearAdminError(domainAccountID: number, accountID: number, isOptimisticAccount = false) {
    const PERMISSION_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${accountID}`;

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        [PERMISSION_KEY]: null,
    });

    // The account only ever existed to carry the failed add, so dismissing it takes the placeholder details with it.
    if (isOptimisticAccount) {
        Onyx.update([buildPersonalDetailsUpdate({[accountID]: null})]);
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        adminErrors: {
            [accountID]: null,
        },
    });

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        admin: {
            [accountID]: null,
        },
    });
}
/**
 * Removes admin access for a domain member
 */
function revokeDomainAdminAccess(domainAccountID: number, accountID: number) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: {
                        pendingAction: null,
                    },
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                admin: {
                    [accountID]: {
                        pendingAction: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminErrors: {
                    [accountID]: {errors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.error.removeAdmin')},
                },
            },
        },
    ];

    const parameters: RemoveDomainAdminParams = {
        domainAccountID,
        targetAccountID: accountID,
    };

    API.write(WRITE_COMMANDS.REMOVE_DOMAIN_ADMIN, parameters, {optimisticData, successData, failureData});
}

/**
 * Denies a pending domain adminship request.
 */
function declineDomainAdminshipRequest(domainAccountID: number, accountID: number) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                adminshipRequester: {
                    [accountID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminshipRequesterErrors: {
                    [accountID]: {
                        errors: null,
                    },
                },
            },
        },
    ];
    // The requester is dropped only once the decline lands, not optimistically: while offline the entry has to survive so
    // the row keeps rendering with its `DELETE` pending action, and on failure it has to survive so the row can show the error.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                domain_adminRequesters: {[accountID]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                adminshipRequester: {
                    [accountID]: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                adminshipRequester: {
                    [accountID]: {
                        pendingAction: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                adminshipRequesterErrors: {
                    [accountID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.declineRequestError'),
                    },
                },
            },
        },
    ];

    const parameters: DeclineDomainAdminshipRequestParams = {
        domainAccountID,
        targetAccountID: accountID,
    };

    API.write(WRITE_COMMANDS.DECLINE_DOMAIN_ADMINSHIP_REQUEST, parameters, {optimisticData, successData, failureData});
}

/** Keeps the request visible until resolution succeeds so offline and failed submissions remain retryable. */
function resolveDomainAccountMergeRequest(domainAccountID: number, mergeRequestID: string, shouldApprove: boolean) {
    const reviewKey = `${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${domainAccountID}` as const;
    const pendingActionsKey = `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}` as const;
    const errorsKey = `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: pendingActionsKey,
            value: {accountMergeRequest: {[mergeRequestID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: errorsKey,
            value: {accountMergeRequestErrors: {[mergeRequestID]: {errors: null}}},
        },
    ];
    const successMarker = shouldApprove ? 'accountMergeRequestApproveSuccess' : 'accountMergeRequestDenySuccess';
    // The backend removes the review entry, so success drops it outright and clears our pending action and error.
    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: reviewKey,
            value: {[mergeRequestID]: null},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: pendingActionsKey,
            value: {accountMergeRequest: {[mergeRequestID]: null}, [successMarker]: {[mergeRequestID]: true}},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: errorsKey,
            value: {accountMergeRequestErrors: {[mergeRequestID]: null}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: pendingActionsKey,
            value: {accountMergeRequest: {[mergeRequestID]: {pendingAction: null}}},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: errorsKey,
            value: {
                accountMergeRequestErrors: {
                    [mergeRequestID]: {errors: getMicroSecondOnyxErrorWithTranslationKey(shouldApprove ? 'domain.admins.approveRequestError' : 'domain.admins.declineRequestError')},
                },
            },
        },
    ];
    const parameters: ApproveDomainAccountMergeRequestParams | DenyDomainAccountMergeRequestParams = {domainAccountID, mergeRequestID};
    return API.write(shouldApprove ? WRITE_COMMANDS.APPROVE_DOMAIN_ACCOUNT_MERGE_REQUEST : WRITE_COMMANDS.DENY_DOMAIN_ACCOUNT_MERGE_REQUEST, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function approveDomainAccountMergeRequest(domainAccountID: number, mergeRequestID: string) {
    return resolveDomainAccountMergeRequest(domainAccountID, mergeRequestID, true);
}

function denyDomainAccountMergeRequest(domainAccountID: number, mergeRequestID: string) {
    return resolveDomainAccountMergeRequest(domainAccountID, mergeRequestID, false);
}

function clearDomainAccountMergeRequestError(domainAccountID: number, mergeRequestID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {accountMergeRequestErrors: {[mergeRequestID]: {errors: null}}});
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {accountMergeRequest: {[mergeRequestID]: null}});
}

/**
 * Clears a resolved account merge request's confirmation marker once its toast has been shown, so it never resurfaces on a later visit.
 */
function clearDomainAccountMergeRequestSuccess(domainAccountID: number, mergeRequestID: string, shouldApprove: boolean) {
    const successMarker = shouldApprove ? 'accountMergeRequestApproveSuccess' : 'accountMergeRequestDenySuccess';
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {[successMarker]: {[mergeRequestID]: null}});
}

/**
 * Clears errors and pending actions after trying to approve or deny a domain adminship request
 */
function clearAdminshipRequesterError(domainAccountID: number, accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        adminshipRequesterErrors: {
            [accountID]: null,
        },
    });

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        adminshipRequester: {
            [accountID]: null,
        },
    });
}

/**
 * Drops adminship request errors whose request is gone, so they cannot land on a row belonging to a later request from the same account.
 */
function clearStaleAdminshipRequesterErrors(domainAccountID: number, accountIDs: number[]) {
    if (accountIDs.length === 0) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        adminshipRequesterErrors: accountIDs.reduce<Record<number, null>>((acc, accountID) => {
            acc[accountID] = null;

            return acc;
        }, {}),
    });
}

/**
 * Removes the domain
 */
function resetDomain(domainAccountID: number, domainName: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                errors: null,
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {pendingAction: null},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                errors: getMicroSecondOnyxErrorWithTranslationKey('domain.admins.error.removeDomain'),
            },
        },
    ];

    const parameters: DeleteDomainParams = {
        domainAccountID,
        domainName,
    };

    API.write(WRITE_COMMANDS.DELETE_DOMAIN, parameters, {optimisticData, successData, failureData});
}

/**
 * Clears domain related errors and pending actions.
 */
function clearDomainErrors(domainAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        errors: null,
    });
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        pendingAction: null,
    });
}

/**
 * Adds a member to a domain
 * @param domainAccountID Account ID of a domain
 * @param email Email of a user to be added
 * @param defaultSecurityGroupID Security group ID to be used for optimistic updates
 */
function addMemberToDomain(domainAccountID: number, email: string, defaultSecurityGroupID: string) {
    const DOMAIN_SECURITY_GROUP: SecurityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${defaultSecurityGroupID}`;
    const optimisticAccountID = generateAccountID(email);
    const optimisticMembership: NonNullable<OnyxMergeInput<typeof ONYXKEYS.COLLECTION.DOMAIN>> = {};
    optimisticMembership[DOMAIN_SECURITY_GROUP] = {shared: {[optimisticAccountID]: 'read'}};

    const optimisticData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
              | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
              | typeof ONYXKEYS.COLLECTION.DOMAIN
              | typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS
          >
        | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: optimisticMembership,
        },
        buildPersonalDetailsUpdate({
            [optimisticAccountID]: {
                accountID: optimisticAccountID,
                login: email,
                avatar: USER_AVATARS.getURL(getDefaultAvatarName({accountID: optimisticAccountID, accountEmail: email})) ?? '',
                isOptimisticPersonalDetail: true,
            },
        }),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [email]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [email]: {
                        errors: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: 'members', id: String(optimisticAccountID)},
        },
    ];

    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN> | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [email]: {
                        pendingAction: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [email]: {
                        errors: null,
                    },
                },
            },
        },
        buildPersonalDetailsUpdate({[optimisticAccountID]: null}),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [DOMAIN_SECURITY_GROUP]: {
                    shared: {
                        [optimisticAccountID]: null,
                    },
                },
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, Partial<DomainSecurityGroup>>,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [email]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('domain.members.error.addMember'),
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [email]: {
                        pendingAction: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: null, id: null},
        },
    ];

    const params: AddMemberToDomainParams = {
        email,
        domainAccountID,
    };

    API.write(WRITE_COMMANDS.ADD_DOMAIN_MEMBER, params, {optimisticData, successData, failureData});
}

/**
 * Removes an error and pending actions after trying to add member. It clears errors for both email and accountID
 * @param securityGroupID ID of the group the member sits in, needed to drop an optimistic membership
 */
function clearDomainMemberError(domainAccountID: number, accountID: number, email: string, securityGroupID?: string, isOptimisticAccount = false) {
    // The account only ever existed to carry the failed add, so dismissing it takes the group membership and the placeholder
    // details with it. Its pending action cannot gate this: failureData clears that before the error is ever shown.
    if (isOptimisticAccount) {
        if (securityGroupID) {
            Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
                [`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${securityGroupID}`]: {
                    shared: {
                        [accountID]: null,
                    },
                },
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, Partial<DomainSecurityGroup>>);
        }

        Onyx.update([buildPersonalDetailsUpdate({[accountID]: null})]);
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        memberErrors: {
            [email]: null,
            [accountID]: null,
        },
    });

    // Lock and unlock requests may still be in flight when an unrelated member error is dismissed.
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        member: {
            [email]: null,
            [accountID]: {
                pendingAction: null,
                vacationDelegate: null,
                twoFactorAuthExemptEmails: null,
                changeDomainSecurityGroup: null,
            },
        },
    });
}

/**
 * Sends a request to remove a user from a domain and close their account
 * @param domainAccountID Account ID of a domain
 * @param domain Domain name
 * @param targetEmail Email of a user to be removed
 * @param targetAccountID Account ID of the removed user, which their adminship request is keyed by
 * @param securityGroupsData Data of a security group user is in
 * @param overrideProcessingReports "Force" flag. If true user will be removed regardless of if they have outstanding reports
 */
function closeUserAccount(
    domainAccountID: number,
    domain: string,
    targetEmail: string,
    targetAccountID: number,
    securityGroupsData: UserSecurityGroupData,
    overrideProcessingReports = false,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {[targetEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                adminshipRequester: {[targetAccountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetEmail]: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {[targetEmail]: null},
                adminshipRequester: {[targetAccountID]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                domain_adminRequesters: {[targetAccountID]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetEmail]: null,
                },
                adminshipRequesterErrors: {
                    [targetAccountID]: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetEmail]: {errors: getMicroSecondOnyxErrorWithTranslationKey('domain.members.error.removeMember')},
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {[targetEmail]: null},
                adminshipRequester: {[targetAccountID]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: (securityGroupsData?.key
                ? {
                      [securityGroupsData.key]: securityGroupsData.securityGroup,
                  }
                : {}) as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, Partial<DomainSecurityGroup>>,
        },
    ];

    const parameters: DeleteDomainMemberParams = {
        domain,
        domainAccountID,
        targetEmail,
        overrideProcessingReports,
    };

    API.write(WRITE_COMMANDS.DELETE_DOMAIN_MEMBER, parameters, {optimisticData, successData, failureData});
}

function toggleTwoFactorAuthRequiredForDomain(domainAccountID: number, domainName: string, twoFactorAuthRequired: boolean, twoFactorAuthCode?: string) {
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
            | typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    twoFactorAuthRequired: twoFactorAuthRequired ? true : undefined,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                twoFactorAuthRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                setTwoFactorAuthRequiredError: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
            value: null,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                twoFactorAuthRequired: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                setTwoFactorAuthRequiredError: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
            value: null,
        },
    ];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
            | typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    twoFactorAuthRequired: !twoFactorAuthRequired,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                setTwoFactorAuthRequiredError: twoFactorAuthCode ? null : getMicroSecondOnyxErrorWithTranslationKey('domain.common.forceTwoFactorAuthError'),
            },
        },
        ...(twoFactorAuthCode
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
                      value: {
                          errors: getMicroSecondOnyxErrorWithTranslationKey('domain.common.forceTwoFactorAuthError'),
                      },
                  } as OnyxUpdate<typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE>,
              ]
            : []),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                twoFactorAuthRequired: null,
            },
        },
    ];

    const params: ToggleTwoFactorAuthRequiredForDomainParams = {
        domainAccountID,
        domainName,
        enabled: twoFactorAuthRequired,
        twoFactorAuthCode,
    };

    API.write(WRITE_COMMANDS.TOGGLE_TWO_FACTOR_AUTH_REQUIRED_FOR_DOMAIN, params, {optimisticData, failureData, successData});
}

function clearToggleTwoFactorAuthRequiredForDomainError(domainAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        setTwoFactorAuthRequiredError: null,
    });
}

function clearValidateDomainTwoFactorCodeError() {
    Onyx.set(ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE, null);
}

/**
 * @param clearAfter - UTC datetime (yyyy-MM-dd HH:mm:ss) when the backend should clear the delegate. No value means it never clears.
 */
function setDomainVacationDelegate(
    domainAccountID: number,
    domainMemberAccountID: number,
    creator: string,
    vacationer: string,
    delegate: string,
    vacationDelegate?: BaseVacationDelegate,
    clearAfter?: string,
) {
    const optimisticVacationDelegate: NullishDeep<BaseVacationDelegate> = {
        delegate,
        creator,
        clearAfter: clearAfter ?? null,
        previousDelegate: vacationDelegate?.delegate,
        previousClearAfter: vacationDelegate?.clearAfter ?? null,
    };
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [`${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}`]: optimisticVacationDelegate,
            } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX, NullishDeep<BaseVacationDelegate>>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [vacationer]: {
                        vacationDelegate: vacationDelegate?.delegate ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [vacationer]: {
                        vacationDelegateErrors: null,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [`${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}`]: {
                    previousDelegate: null,
                    previousClearAfter: null,
                },
            } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX, NullishDeep<BaseVacationDelegate>>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [vacationer]: {
                        vacationDelegateErrors: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [vacationer]: {
                        vacationDelegate: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [vacationer]: {
                        vacationDelegateErrors: getMicroSecondOnyxErrorWithTranslationKey('domain.members.error.vacationDelegate'),
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [vacationer]: {
                        vacationDelegate: null,
                    },
                },
            },
        },
    ];

    const parameters: SetVacationDelegateParams = {
        creator,
        vacationerEmail: vacationer,
        vacationDelegateEmail: delegate,
        clearAfter,
        overridePolicyDiffWarning: true,
        domainAccountID,
    };

    API.write(WRITE_COMMANDS.SET_VACATION_DELEGATE, parameters, {optimisticData, successData, failureData});
}

function deleteDomainVacationDelegate(domainAccountID: number, domainMemberAccountID: number, vacationer: string, vacationDelegate: BaseVacationDelegate) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [`${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}`]: {
                    creator: null,
                    delegate: null,
                    clearAfter: null,
                    previousDelegate: vacationDelegate?.delegate,
                    previousClearAfter: vacationDelegate?.clearAfter ?? null,
                },
            } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX, NullishDeep<BaseVacationDelegate>>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [vacationer]: {
                        vacationDelegate: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [vacationer]: {
                        vacationDelegateErrors: null,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [vacationer]: {
                        vacationDelegate: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [vacationer]: {
                        vacationDelegateErrors: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [`${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}`]: vacationDelegate,
            } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX, NullishDeep<BaseVacationDelegate>>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [vacationer]: {
                        vacationDelegate: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [vacationer]: {
                        vacationDelegateErrors: getMicroSecondOnyxErrorWithTranslationKey('domain.members.error.vacationDelegate'),
                    },
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.DELETE_VACATION_DELEGATE, {vacationerEmail: vacationer, domainAccountID}, {optimisticData, successData, failureData});
}

function clearVacationDelegateError(domainAccountID: number, domainMemberAccountID: number, domainMemberEmail: string, previousDelegate?: string, previousClearAfter?: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        [`${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}`]: {
            delegate: previousDelegate ?? null,
            clearAfter: previousClearAfter ?? null,
        },
    } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX, NullishDeep<BaseVacationDelegate>>);

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        memberErrors: {
            [domainMemberEmail]: {
                vacationDelegateErrors: null,
            },
        },
    });

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        member: {
            [domainMemberEmail]: {
                vacationDelegate: null,
            },
        },
    });
}

function setTwoFactorAuthExemptEmailForDomain(domainAccountID: number, accountID: number, exemptEmails: string[], targetEmail: string, force2FA: boolean, twoFactorAuthCode?: string) {
    let newExemptEmails;
    if (force2FA) {
        newExemptEmails = exemptEmails.filter((email) => email !== targetEmail);
    } else if (twoFactorAuthCode === undefined) {
        newExemptEmails = [...exemptEmails, targetEmail];
    } else {
        newExemptEmails = exemptEmails;
    }

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
            | typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    twoFactorAuthExemptEmails: newExemptEmails,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [accountID]: {
                        twoFactorAuthExemptEmails: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetEmail]: {
                        twoFactorAuthExemptEmailsError: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
            value: null,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [accountID]: {
                        twoFactorAuthExemptEmails: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetEmail]: {
                        twoFactorAuthExemptEmailsError: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
            value: null,
        },
    ];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS
            | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS
            | typeof ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    twoFactorAuthExemptEmails: exemptEmails,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [accountID]: {
                        twoFactorAuthExemptEmails: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetEmail]: {
                        twoFactorAuthExemptEmailsError: twoFactorAuthCode ? null : getMicroSecondOnyxErrorWithTranslationKey('domain.common.forceTwoFactorAuthError'),
                    },
                },
            },
        },
        ...(twoFactorAuthCode
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
                      value: {
                          errors: getMicroSecondOnyxErrorWithTranslationKey('domain.common.forceTwoFactorAuthError'),
                      },
                  },
              ]
            : []),
    ];

    const params: SetTwoFactorAuthExemptEmailForDomainParams = {
        domainAccountID,
        targetEmail,
        enabled: !force2FA,
        twoFactorAuthCode,
    };

    API.write(WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN, params, {optimisticData, successData, failureData});
}

function clearTwoFactorAuthExemptEmailsErrors(domainAccountID: number, email: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        memberErrors: {
            [email]: {twoFactorAuthExemptEmailsError: null},
        },
    });
}

function resetDomainMemberTwoFactorAuth(domainAccountID: number, targetAccountID: number, targetEmail: string, twoFactorAuthCode: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [targetAccountID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetAccountID]: {
                        errors: null,
                    },
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [targetAccountID]: {
                        pendingAction: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetAccountID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('domain.common.forceTwoFactorAuthError'),
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {
                    [targetAccountID]: {
                        pendingAction: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [targetAccountID]: {
                        errors: null,
                    },
                },
            },
        },
    ];

    const params: ResetDomainMemberTwoFactorAuthParams = {
        domainAccountID,
        targetAccountID,
        targetEmail,
        twoFactorAuthCode,
    };

    API.write(WRITE_COMMANDS.RESET_DOMAIN_MEMBER_TWO_FACTOR_AUTH, params, {optimisticData, failureData, successData});
}

/**
 * Signs a domain member out on all of their devices. The request waits for the server and is never queued, because
 * replaying it after reconnecting could sign the member out long after the admin gave up on it.
 *
 * @returns whether the member was signed out, so the confirmation can stay open with an error and offer a retry
 */
async function revokeDomainMemberSessions(domainAccountID: number, accountID: number, translate: LocalizedTranslate): Promise<boolean> {
    if (getIsOffline()) {
        return false;
    }

    try {
        const params: RevokeDomainMemberSessionsParams = {
            domainAccountID,
            accountIDList: String(accountID),
        };
        // eslint-disable-next-line rulesdir/no-api-side-effects-method -- Sign-out must wait for the server response and must never enter the persisted write queue.
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REVOKE_DOMAIN_MEMBER_SESSIONS, params);
        // These outcome fields aren't on the shared Response type, where a `status` key would clash with the HTTP status other responses use.
        const outcome: Record<string, unknown> = response ?? {};
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS || outcome.status !== CONST.DOMAIN.REVOKE_MEMBER_SESSIONS_STATUS.COMPLETED) {
            return false;
        }

        // An admin who signs out their own account loses this session too, so they follow the self-service sign-out.
        if (outcome.wasCallerSignedOut === true) {
            await finishSigningOutOnAllDevices(translate);
            return true;
        }

        Growl.success({bodyText: translate('domain.members.signOutAllDevicesSuccess'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
        return true;
    } catch (error) {
        Log.hmmm('Unable to sign out domain member on all devices', {error});
        return false;
    }
}

function exportMembersToCSV(domainAccountID: number, onDownloadFailed: () => void, translate: LocalizedTranslate) {
    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_DOMAIN_MEMBERS_CSV, {
        domainAccountID,
    });

    const fileName = 'DomainMembers.csv';

    const formData = buildDownloadFormData(getCommandURL({command: WRITE_COMMANDS.EXPORT_DOMAIN_MEMBERS_CSV}), finalParameters);

    fileDownload(translate, getCommandURL({command: WRITE_COMMANDS.EXPORT_DOMAIN_MEMBERS_CSV}), fileName, '', false, formData, CONST.NETWORK.METHOD.POST, onDownloadFailed);
}

/**
 * Moves a domain member from one security group to another with optimistic updates.
 * @param domainAccountID - The account ID of the domain
 * @param domainName - The name of the domain
 * @param employeeEmail - The email of the member being moved
 * @param accountID - The account ID of the member being moved
 * @param currentSecurityGroupKey - The Onyx key of the member's current security group
 * @param currentSecurityGroup - The current security group data
 * @param targetSecurityGroupKey - The Onyx key of the target security group
 */
function changeDomainSecurityGroup(
    domainAccountID: number,
    domainName: string,
    employeeEmail: string,
    accountID: number,
    currentSecurityGroupKey: SecurityGroupKey,
    currentSecurityGroup: Partial<DomainSecurityGroup>,
    targetSecurityGroupKey: SecurityGroupKey,
) {
    const accountIDStr = String(accountID);
    const optimisticMembership: NonNullable<OnyxMergeInput<typeof ONYXKEYS.COLLECTION.DOMAIN>> = {};
    optimisticMembership[currentSecurityGroupKey] = {shared: {[accountIDStr]: null}};
    optimisticMembership[targetSecurityGroupKey] = {shared: {[accountIDStr]: 'read'}};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: optimisticMembership,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {[employeeEmail]: {changeDomainSecurityGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE as PendingAction}},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {[employeeEmail]: null},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {[employeeEmail]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {[employeeEmail]: null},
            },
        },
    ];

    const rollbackMembership: NonNullable<OnyxMergeInput<typeof ONYXKEYS.COLLECTION.DOMAIN>> = {};
    // The target assignment must win when both keys name the same group.
    rollbackMembership[currentSecurityGroupKey] = {shared: {[accountIDStr]: currentSecurityGroup.shared?.[accountIDStr]}};
    rollbackMembership[targetSecurityGroupKey] = {shared: {[accountIDStr]: null}};

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS | typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: rollbackMembership,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                member: {[employeeEmail]: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                memberErrors: {
                    [employeeEmail]: {changeDomainSecurityGroupErrors: getMicroSecondOnyxErrorWithTranslationKey('domain.members.error.moveMember')},
                },
            },
        },
    ];

    const newID = targetSecurityGroupKey.replace(CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, '');

    const parameters: ChangeDomainSecurityGroupParams = {
        domainName,
        newID,
        employeeEmail,
        domainAccountID,
    };

    API.write(WRITE_COMMANDS.CHANGE_DOMAIN_SECURITY_GROUP, parameters, {optimisticData, successData, failureData});
}

function clearChangeDomainSecurityGroupError(domainAccountID: number, memberEmail: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        memberErrors: {
            [memberEmail]: {
                changeDomainSecurityGroupErrors: null,
            },
        },
    });

    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        member: {
            [memberEmail]: {
                changeDomainSecurityGroup: null,
            },
        },
    });
}

function setDomainMembersSelectedForMove(memberAccountIDs: string[]) {
    Onyx.set(ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE, memberAccountIDs);
}

function clearDomainMembersSelectedForMove() {
    Onyx.set(ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE, []);
}

/**
 * Updates a setting of a domain security group
 *
 * @param domainAccountID - The account ID of the domain
 * @param groupID - The ID of the security group
 * @param currentSecurityGroup - The current security group data
 * @param newSettingValue - The setting value we want to update
 * @param settingsName - The setting name we want to update
 */
function updateDomainSecurityGroup(
    domainAccountID: number,
    groupID: string,
    currentSecurityGroup: DomainSecurityGroup,
    newSettingValue: Partial<DomainSecurityGroup>,
    settingsName: keyof DomainSecurityGroup,
) {
    const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;
    const newSecurityGroup = {...currentSecurityGroup, ...newSettingValue};

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: newSecurityGroup,
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, DomainSecurityGroup>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [settingsName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [`${settingsName}Errors`]: null,
                },
            },
        },
    ];

    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [settingsName]: currentSecurityGroup[settingsName] ?? null,
                },
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, Partial<DomainSecurityGroup>>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [settingsName]: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [`${settingsName}Errors`]: getMicroSecondOnyxErrorWithTranslationKey(`domain.common.error`),
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [settingsName]: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    [`${settingsName}Errors`]: null,
                },
            },
        },
    ];

    const params: UpdateDomainSecurityGroupParams = {
        domainAccountID,
        name: SECURITY_GROUP_KEY,
        value: JSON.stringify(newSecurityGroup),
        settingsName,
    };

    API.write(WRITE_COMMANDS.UPDATE_DOMAIN_SECURITY_GROUP, params, {optimisticData, failureData, successData});
}

/**
 * Deletes a domain security group.
 *
 * @param domainAccountID - The account ID of the domain
 * @param groupID - The ID of the security group to delete
 * @param currentSecurityGroup - The current security group data
 */
function deleteDomainSecurityGroup(domainAccountID: number, groupID: string) {
    const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    deleteGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    deleteGroup: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('domain.groups.deleteGroupError'),
                },
            },
        },
    ];

    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: null,
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, Partial<DomainSecurityGroup> | null>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    deleteGroup: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: null,
            },
        },
    ];

    const params: DeleteDomainSecurityGroupParams = {
        domainAccountID,
        name: SECURITY_GROUP_KEY,
    };

    API.write(WRITE_COMMANDS.DELETE_DOMAIN_SECURITY_GROUP, params, {optimisticData, failureData, successData});
}

/**
 * Clears the base error left on a security group after a failed delete attempt.
 * The group itself is already restored by failureData, so this only clears the error.
 */
function clearGroupDeleteError(domainAccountID: number, groupID: string) {
    const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        [SECURITY_GROUP_KEY]: {
            errors: null,
        },
    });
}

/**
 * Removes an error after trying to change the security group setting
 */
function clearDomainSecurityGroupSettingError(domainAccountID: number, groupID: string, settingsName: keyof DomainSecurityGroupErrors) {
    const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        [SECURITY_GROUP_KEY]: {
            [settingsName]: null,
        },
    });
}

/**
 * Sets the default security group for a domain
 * @param domainAccountID - The account ID of the domain
 * @param groupID - The ID of the security group to set as default
 * @param previousGroupID - The ID of the previously default security group
 */
function setDefaultSecurityGroup(domainAccountID: number, groupID: string, previousGroupID?: string) {
    const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            // backend API uses snake_case for domain_defaultSecurityGroupID
            // eslint-disable-next-line @typescript-eslint/naming-convention
            value: {domain_defaultSecurityGroupID: groupID},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    defaultSecurityGroupID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    defaultSecurityGroupIDErrors: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN | typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            // backend API uses snake_case for domain_defaultSecurityGroupID
            // eslint-disable-next-line @typescript-eslint/naming-convention
            value: {domain_defaultSecurityGroupID: previousGroupID},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    defaultSecurityGroupID: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    defaultSecurityGroupIDErrors: getMicroSecondOnyxErrorWithTranslationKey('domain.common.error'),
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS | typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    defaultSecurityGroupID: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    defaultSecurityGroupIDErrors: null,
                },
            },
        },
    ];

    const params: SetDefaultDomainSecurityGroupParams = {
        domainAccountID,
        groupID,
    };

    API.write(WRITE_COMMANDS.SET_DEFAULT_DOMAIN_SECURITY_GROUP, params, {optimisticData, failureData, successData});
}

function setDomainGroupCreatePreferredPolicyID(policyID: string) {
    Onyx.set(ONYXKEYS.DOMAIN_GROUP_CREATE_PREFERRED_POLICY_ID, policyID);
}

function clearDomainGroupCreatePreferredPolicyID() {
    Onyx.set(ONYXKEYS.DOMAIN_GROUP_CREATE_PREFERRED_POLICY_ID, null);
}

/**
 * Creates a new domain security group with the given configuration
 * @param domainAccountID - The account ID of the domain
 * @param newSecurityGroup - The security group data to create
 * @param shouldSetAsDefaultGroup - Whether we want to set newly created security group as the default
 * @param previousDefaultGroupID - The current default group ID, used to revert on failure when shouldSetAsDefaultGroup is true
 */
function createDomainSecurityGroup(domainAccountID: number, newSecurityGroup: DomainSecurityGroup, shouldSetAsDefaultGroup = false, previousDefaultGroupID?: string) {
    const groupID = String(Num.generateRandom6DigitID());
    const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;

    const optimisticData: Array<
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: newSecurityGroup,
                // backend API uses snake_case for domain_defaultSecurityGroupID
                // eslint-disable-next-line @typescript-eslint/naming-convention
                ...(shouldSetAsDefaultGroup && {domain_defaultSecurityGroupID: groupID}),
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, DomainSecurityGroup>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    createGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    errors: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: 'groups', id: groupID},
        },
    ];

    const failureData: Array<
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: newSecurityGroup,
                // backend API uses snake_case for domain_defaultSecurityGroupID
                // eslint-disable-next-line @typescript-eslint/naming-convention
                ...(shouldSetAsDefaultGroup && {domain_defaultSecurityGroupID: previousDefaultGroupID}),
            } as PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, DomainSecurityGroup>,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    createGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('domain.groups.createGroupError'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
            value: {type: null, id: null},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    createGroup: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            value: {
                [SECURITY_GROUP_KEY]: {
                    errors: null,
                },
            },
        },
    ];

    const params: CreateDomainSecurityGroupParams = {
        domainAccountID,
        name: SECURITY_GROUP_KEY,
        value: JSON.stringify(newSecurityGroup),
        shouldSetAsDefaultGroup,
    };

    API.write(WRITE_COMMANDS.CREATE_DOMAIN_SECURITY_GROUP, params, {optimisticData, failureData, successData});
}

/**
 * Removes an error and the optimistic security group entry after a failed group creation
 */
function clearGroupCreateError(domainAccountID: number, groupID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        [`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`]: null,
    });
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        [`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`]: null,
    });
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        [`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`]: null,
    });
}

function clearDomainHighlightItems(domainAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`, {type: null, id: null});
}

export {
    revokeDomainMemberSessions,
    getDomainValidationCode,
    validateDomain,
    resetDomainValidationError,
    openDomainPage,
    getSamlSettings,
    setSamlEnabled,
    resetSamlEnabledError,
    setSamlRequired,
    resetSamlRequiredError,
    setSamlIdentity,
    getScimToken,
    createDomain,
    resetCreateDomainForm,
    setCreateDomainAlreadyHaveAccessError,
    clearCreateDomainAccountID,
    clearDomainFromFailedCreation,
    clearStaleDomainFromFailedCreation,
    setPrimaryContact,
    clearSetPrimaryContactError,
    requestDomainAdminship,
    clearRequestAdminshipError,
    toggleConsolidatedDomainBilling,
    clearToggleConsolidatedDomainBillingErrors,
    addAdminToDomain,
    approveDomainAdminshipRequest,
    clearAdminError,
    revokeDomainAdminAccess,
    declineDomainAdminshipRequest,
    denyDomainAccountMergeRequest,
    approveDomainAccountMergeRequest,
    clearDomainAccountMergeRequestError,
    clearDomainAccountMergeRequestSuccess,
    clearAdminshipRequesterError,
    clearStaleAdminshipRequesterErrors,
    resetDomain,
    clearDomainErrors,
    addMemberToDomain,
    clearDomainMemberError,
    closeUserAccount,
    toggleTwoFactorAuthRequiredForDomain,
    clearToggleTwoFactorAuthRequiredForDomainError,
    clearValidateDomainTwoFactorCodeError,
    setDomainVacationDelegate,
    deleteDomainVacationDelegate,
    clearVacationDelegateError,
    setTwoFactorAuthExemptEmailForDomain,
    clearTwoFactorAuthExemptEmailsErrors,
    resetDomainMemberTwoFactorAuth,
    exportMembersToCSV,
    changeDomainSecurityGroup,
    clearChangeDomainSecurityGroupError,
    setDomainMembersSelectedForMove,
    clearDomainMembersSelectedForMove,
    updateDomainSecurityGroup,
    deleteDomainSecurityGroup,
    clearGroupDeleteError,
    clearDomainSecurityGroupSettingError,
    setDefaultSecurityGroup,
    setDomainGroupCreatePreferredPolicyID,
    clearDomainGroupCreatePreferredPolicyID,
    createDomainSecurityGroup,
    clearGroupCreateError,
    clearDomainHighlightItems,
};
