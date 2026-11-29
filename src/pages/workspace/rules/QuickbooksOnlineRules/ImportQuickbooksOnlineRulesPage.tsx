/** The upload step of the QuickBooks Online rules import */
import ImportSpreadsheet from '@components/ImportSpreadsheet';

import useLocalize from '@hooks/useLocalize';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {isQuickbooksOnlineRulesExport} from '@libs/QuickbooksOnlineRulesImportUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type ImportQuickbooksOnlineRulesPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_QUICKBOOKS_ONLINE_IMPORT_UPLOAD>;

/** Rejects a file other than a QuickBooks Online rules export before the review screen, which can't read it */
function getRulesFileError(rows: string[][]): TranslationPaths | undefined {
    return isQuickbooksOnlineRulesExport(rows) ? undefined : 'workspace.rules.quickbooksOnlineRulesImport.invalidFile';
}

function ImportQuickbooksOnlineRulesPage({route}: ImportQuickbooksOnlineRulesPageProps) {
    const {policyID} = route.params;
    const {translate} = useLocalize();

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ImportSpreadsheet
                title={translate('workspace.rules.quickbooksOnlineRulesImport.title')}
                backTo={ROUTES.RULES_QUICKBOOKS_ONLINE_IMPORT.getRoute(policyID)}
                goTo={ROUTES.RULES_QUICKBOOKS_ONLINE_IMPORTED.getRoute(policyID)}
                getSpreadsheetDataError={getRulesFileError}
            />
        </AccessOrNotFoundWrapper>
    );
}

export default ImportQuickbooksOnlineRulesPage;
