import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';

import {getVisibleCompanyCardFeedsForSelector} from '@libs/CardFeedUtils';
import {getCardFeedWithDomainID} from '@libs/CardUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {updateSelectedFeed} from '@userActions/Card';
import {linkCardFeedToPolicy} from '@userActions/CompanyCards';
import {clearGetAccessiblePoliciesErrors, validateUserAndGetAccessiblePolicies} from '@userActions/Policy/Policy';
import {resendValidateCode} from '@userActions/User';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {CompanyCardFeedWithDomainID, CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect, useState} from 'react';

type WorkspaceVerifyWorkAccountPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL>;

type WorkspaceVerifyWorkAccountPageContentProps = Pick<WorkspaceVerifyWorkAccountPageProps, 'route'>;

function WorkspaceVerifyWorkAccountPageContent({route}: WorkspaceVerifyWorkAccountPageContentProps) {
    const {policyID, feed} = route.params;
    const {translate} = useLocalize();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const workEmail = usePrimaryContactMethod();

    const [getAccessiblePoliciesAction] = useOnyx(ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES);
    const {accountID} = useCurrentUserPersonalDetails();
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const feedInfo = useOnyxState((state) =>
        getVisibleCompanyCardFeedsForSelector(
            state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
            translate,
            feedKeysWithCards,
            state[ONYXKEYS.COLLECTION.POLICY],
            state[ONYXKEYS.COLLECTION.DOMAIN],
            accountID,
        ).find((item) => item.id === feed),
    );
    const normalizedWorkEmail = workEmail?.toLowerCase();
    const isWorkEmailValidated = !!Object.entries(loginList ?? {}).find(([login]) => login.toLowerCase() === normalizedWorkEmail)?.[1]?.validatedDate;
    const {fundID, feed: feedName, country} = feedInfo ?? {};
    const [feedWithError, setFeedWithError] = useState<{error?: Errors} | undefined>(undefined);
    const [loading, setLoading] = useState(false);

    const sendValidateCode = () => {
        if (!workEmail) {
            return;
        }
        resendValidateCode({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT}, workEmail);
    };

    const validateAccountAndMerge = (validateCode: string) => {
        validateUserAndGetAccessiblePolicies(validateCode);
    };

    const onDismissError = () => {
        setFeedWithError(undefined);
    };

    useEffect(() => {
        if (!fundID || !feedName || !isWorkEmailValidated) {
            return;
        }
        let isCancelled = false;
        setLoading(true);
        // The card feed name types leave out Plaid feed keys (plaid.ins_*); adding them reaches the 68 src files that name those types
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const feedValue = getCardFeedWithDomainID(feedName, fundID) as CompanyCardFeedWithDomainID;
        // The card feed name types leave out Plaid feed keys (plaid.ins_*); adding them reaches the 68 src files that name those types
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        linkCardFeedToPolicy(Number(fundID), policyID, CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD, country, feedName as CompanyCardFeedWithNumber)
            .then(() => {
                if (isCancelled) {
                    return;
                }
                updateSelectedFeed(feedValue, policyID);
                Navigation.closeRHPFlow();
            })
            .catch((error: TranslationPaths) => {
                if (isCancelled) {
                    return;
                }
                setFeedWithError({
                    error: getMicroSecondOnyxErrorWithTranslationKey(error),
                });
            })
            .finally(() => {
                if (!isCancelled) {
                    setLoading(false);
                }
            });
        return () => {
            isCancelled = true;
        };
    }, [feed, fundID, feedName, country, isWorkEmailValidated, policyID]);

    return (
        <ValidateCodeActionContent
            handleSubmitForm={validateAccountAndMerge}
            sendValidateCode={sendValidateCode}
            validateCodeReasonCode={COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT}
            validateCodeActionErrorField="getAccessiblePolicies"
            clearError={feedWithError?.error ? onDismissError : clearGetAccessiblePoliciesErrors}
            isLoading={loading || getAccessiblePoliciesAction?.loading}
            validateError={feedWithError?.error ? feedWithError?.error : getAccessiblePoliciesAction?.errors}
            title={translate('onboarding.workEmailValidation.title')}
            descriptionPrimary={translate('onboarding.workEmailValidation.securityCodeSent', workEmail)}
            onClose={() => {
                Navigation.goBack();
            }}
        />
    );
}

function WorkspaceVerifyWorkAccountPage({route}: WorkspaceVerifyWorkAccountPageProps) {
    const {policyID} = route.params;

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <WorkspaceVerifyWorkAccountPageContent route={route} />
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceVerifyWorkAccountPage;
