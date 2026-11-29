import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type DeepValueOf from '@src/types/utils/DeepValueOf';
import type IconAsset from '@src/types/utils/IconAsset';

type ImportMerchantRulesOptionParams = {
    /** The policy ID the merchant rules belong to */
    policyID: string;

    /** Whether the current user can write rules on the policy */
    canWriteRules: boolean;

    /** Shows the read-only explanation modal when the user cannot write rules */
    showReadOnlyModal: () => void;

    /** Locale translate function */
    translate: LocaleContextProps['translate'];

    /** Icon shown next to the option */
    icon: IconAsset;

    /** Sends plans without merchant rules to the upgrade flow, coming back to the given route. Returns true when it navigated. */
    tryNavigateToUpgrade?: (backTo: Route) => boolean;
};

type SecondaryAction = DeepValueOf<typeof CONST.POLICY.SECONDARY_ACTIONS>;

type ImportOptionDetails = Pick<DropdownOption<SecondaryAction>, 'text' | 'value' | 'sentryLabel'> & {
    /** The first page of the import */
    route: Route;
};

/** Builds a dropdown option that opens an import of merchant rules, once the user is allowed to write them */
function buildImportOption(
    {canWriteRules, showReadOnlyModal, icon, tryNavigateToUpgrade}: ImportMerchantRulesOptionParams,
    {text, value, sentryLabel, route}: ImportOptionDetails,
): DropdownOption<SecondaryAction> {
    return {
        icon,
        text,
        value,
        sentryLabel,
        onSelected: () => {
            if (!canWriteRules) {
                showReadOnlyModal();
                return;
            }
            if (tryNavigateToUpgrade?.(route)) {
                return;
            }
            Navigation.navigate(route);
        },
    };
}

/** Builds the dropdown option that imports merchant rules from a spreadsheet */
function getImportMerchantRulesOption(params: ImportMerchantRulesOptionParams): DropdownOption<SecondaryAction> {
    return buildImportOption(params, {
        text: params.translate('workspace.rules.merchantRules.importRulesTitle'),
        value: CONST.POLICY.SECONDARY_ACTIONS.IMPORT_SPREADSHEET,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.MORE_MENU_IMPORT_SPREADSHEET,
        route: ROUTES.RULES_MERCHANT_IMPORT.getRoute(params.policyID),
    });
}

/** Builds the dropdown option that imports the bank rules exported from QuickBooks Online as merchant rules */
function getImportQuickbooksOnlineRulesOption(params: ImportMerchantRulesOptionParams): DropdownOption<SecondaryAction> {
    return buildImportOption(params, {
        text: params.translate('workspace.rules.quickbooksOnlineRulesImport.title'),
        value: CONST.POLICY.SECONDARY_ACTIONS.IMPORT_QUICKBOOKS_ONLINE_RULES,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.MORE_MENU_IMPORT_QUICKBOOKS_ONLINE_RULES,
        route: ROUTES.RULES_QUICKBOOKS_ONLINE_IMPORT.getRoute(params.policyID),
    });
}

export default getImportMerchantRulesOption;
export {getImportQuickbooksOnlineRulesOption};
