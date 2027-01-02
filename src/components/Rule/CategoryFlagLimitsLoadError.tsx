/** Keeps a failed category flag read distinct from an empty rules collection. */
import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';

import useLocalize from '@hooks/useLocalize';

import {getPolicyCategories} from '@libs/actions/Policy/Category';
import {getPolicyRules} from '@libs/actions/Policy/Rules';

import React from 'react';

type CategoryFlagLimitsLoadErrorProps = {
    policyID: string;
    shouldLoadCategories?: boolean;
};

function CategoryFlagLimitsLoadError({policyID, shouldLoadCategories}: CategoryFlagLimitsLoadErrorProps) {
    const {translate} = useLocalize();

    const retry = () => {
        if (shouldLoadCategories) {
            getPolicyCategories(policyID);
        }
        getPolicyRules(policyID);
    };

    return (
        <FullPageOfflineBlockingView>
            <FullPageErrorView
                shouldShow
                title={translate('common.genericErrorMessage')}
                buttonTranslationKey="common.tryAgain"
                onButtonPress={retry}
            />
        </FullPageOfflineBlockingView>
    );
}

export default CategoryFlagLimitsLoadError;
