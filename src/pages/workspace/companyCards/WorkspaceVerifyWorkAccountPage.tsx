import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useCardFeedsForActivePolicies from '@hooks/useCardFeedsForActivePolicies';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';

import {getFeedInfo} from '@libs/CardFeedUtils';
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
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx/CardFeeds';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React, {useEffect, useState} from 'react';

type WorkspaceVerifyWorkAccountPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL>;

type WorkspaceVerifyWorkAccountPageContentProps = Pick<WorkspaceVerifyWorkAccountPageProps, 'route'>;

function WorkspaceVerifyWorkAccountPageContent({route}: WorkspaceVerifyWorkAccountPageContentProps) {
    const {policyID, feed} = route.params;
    const {translate} = useLocalize();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const workEmail = usePrimaryContactMethod();

    const [getAccessiblePoliciesAction] = useOnyx(ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES);
    const {cardFeedsByPolicy} = useCardFeedsForActivePolicies();
    const isWorkEmailValidated = workEmail ? !!loginList?.[workEmail]?.validatedDate : false;
    const feedInfo = getFeedInfo(feed, cardFeedsByPolicy);
    const [feedWithError, setFeedWithError] = useState<{error?: Errors} | undefined>(undefined);
    const [loading, setLoading] = useState(false);

    const sendValidateCode = () => {
        if (!workEmail) {
            return;
        }
        resendValidateCode({reasonCode: null}, workEmail);
    };

    const validateAccountAndMerge = (validateCode: string) => {
        validateUserAndGetAccessiblePolicies(validateCode);
    };

    const onDismissError = () => {
        setFeedWithError(undefined);
    };

    useEffect(() => {
        if (!feedInfo) {
            return;
        }
        if (isWorkEmailValidated) {
            setLoading(true);
            // The feed ID comes from the URL and getFeedInfo looks it up among all card feeds, the Expensify Card included; only company feeds link to this page
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const feedValue = getCardFeedWithDomainID(feedInfo.feed, feedInfo.fundID) as CompanyCardFeedWithDomainID;
            linkCardFeedToPolicy(Number(feedInfo.fundID), policyID, CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD, feedInfo?.country, feedInfo.feed)
                .then(() => {
                    updateSelectedFeed(feedValue, policyID);
                    Navigation.closeRHPFlow();
                })
                .catch((error: TranslationPaths) => {
                    setFeedWithError({
                        error: getMicroSecondOnyxErrorWithTranslationKey(error),
                    });
                })
                .finally(() => {
                    setLoading(false);
                });
        }
    }, [feed, feedInfo, isWorkEmailValidated, policyID]);

    return (
        <ValidateCodeActionContent
            handleSubmitForm={validateAccountAndMerge}
            sendValidateCode={sendValidateCode}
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
