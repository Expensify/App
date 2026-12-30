import type {ThemeStyles} from '@styles/index';

import CONST from '@src/CONST';
import type {BankName, BankNameKey} from '@src/types/onyx/Bank';
import type IconAsset from '@src/types/utils/IconAsset';
import ObjectUtils from '@src/types/utils/ObjectUtils';

type BankIconParams = {
    styles: ThemeStyles;
    bankName?: string;
    isCard?: boolean;
    maxIconSize?: number;
};

/**
 * Returns matching asset icon for bankName
 */
function getBankIconAsset(bankNameKey: BankNameKey, isCard: boolean): IconAsset {
    const bankValue = CONST.BANK_NAMES[bankNameKey];

    // This maps bank names to their respective icon paths.
    // The purpose is to avoid importing these at the app startup stage.
    // Depending on whether 'isCard' is true, it selects either a card icon or a bank icon.
    const iconMappings: Record<BankName, unknown> = {
        [CONST.BANK_NAMES.EXPENSIFY]: isCard ? require('@assets/images/cardicons/expensify-card-dark.svg') : require('@assets/images/bank-icons/expensify.svg'),
        [CONST.BANK_NAMES.AMERICAN_EXPRESS]: isCard ? require('@assets/images/cardicons/american-express.svg') : require('@assets/images/bank-icons/american-express.svg'),
        [CONST.BANK_NAMES.BANK_OF_AMERICA]: isCard ? require('@assets/images/cardicons/bank-of-america.svg') : require('@assets/images/bank-icons/bank-of-america.svg'),
        [CONST.BANK_NAMES.BB_T]: isCard ? require('@assets/images/cardicons/bb-t.svg') : require('@assets/images/bank-icons/bb-t.svg'),
        [CONST.BANK_NAMES.CAPITAL_ONE]: isCard ? require('@assets/images/cardicons/capital-one.svg') : require('@assets/images/bank-icons/capital-one.svg'),
        [CONST.BANK_NAMES.CHASE]: isCard ? require('@assets/images/cardicons/chase.svg') : require('@assets/images/bank-icons/chase.svg'),
        [CONST.BANK_NAMES.CHARLES_SCHWAB]: isCard ? require('@assets/images/cardicons/charles-schwab.svg') : require('@assets/images/bank-icons/charles-schwab.svg'),
        [CONST.BANK_NAMES.CITIBANK]: isCard ? require('@assets/images/cardicons/citibank.svg') : require('@assets/images/bank-icons/citibank.svg'),
        [CONST.BANK_NAMES.CITIZENS_BANK]: isCard ? require('@assets/images/cardicons/citizens.svg') : require('@assets/images/bank-icons/citizens-bank.svg'),
        [CONST.BANK_NAMES.DISCOVER]: isCard ? require('@assets/images/cardicons/discover.svg') : require('@assets/images/bank-icons/discover.svg'),
        [CONST.BANK_NAMES.FIDELITY]: isCard ? require('@assets/images/cardicons/fidelity.svg') : require('@assets/images/bank-icons/fidelity.svg'),
        [CONST.BANK_NAMES.GENERIC_BANK]: isCard ? require('@assets/images/cardicons/generic-bank-card.svg') : require('@assets/images/bank-icons/generic-bank-account.svg'),
        [CONST.BANK_NAMES.HUNTINGTON_BANK]: isCard ? require('@assets/images/cardicons/huntington-bank.svg') : require('@assets/images/bank-icons/huntington-bank.svg'),
        [CONST.BANK_NAMES.HUNTINGTON_NATIONAL]: isCard ? require('@assets/images/cardicons/huntington-bank.svg') : require('@assets/images/bank-icons/huntington-bank.svg'),
        [CONST.BANK_NAMES.NAVY_FEDERAL_CREDIT_UNION]: isCard
            ? require('@assets/images/cardicons/navy-federal-credit-union.svg')
            : require('@assets/images/bank-icons/navy-federal-credit-union.svg'),
        [CONST.BANK_NAMES.PNC]: isCard ? require('@assets/images/cardicons/pnc.svg') : require('@assets/images/bank-icons/pnc.svg'),
        [CONST.BANK_NAMES.REGIONS_BANK]: isCard ? require('@assets/images/cardicons/regions-bank.svg') : require('@assets/images/bank-icons/regions-bank.svg'),
        [CONST.BANK_NAMES.SUNTRUST]: isCard ? require('@assets/images/cardicons/suntrust.svg') : require('@assets/images/bank-icons/suntrust.svg'),
        [CONST.BANK_NAMES.TD_BANK]: isCard ? require('@assets/images/cardicons/td-bank.svg') : require('@assets/images/bank-icons/td-bank.svg'),
        [CONST.BANK_NAMES.US_BANK]: isCard ? require('@assets/images/cardicons/us-bank.svg') : require('@assets/images/bank-icons/us-bank.svg'),
        [CONST.BANK_NAMES.USAA]: isCard ? require('@assets/images/cardicons/usaa.svg') : require('@assets/images/bank-icons/usaa.svg'),
    };

    // Fallback to generic bank/card icon
    const iconModule: unknown =
        iconMappings[bankValue] || (isCard ? require('@assets/images/cardicons/generic-bank-card.svg') : require('@assets/images/bank-icons/generic-bank-account.svg'));

    // Web wraps the asset in its module, which exports it as an own `default`; native returns the asset itself (a number or `{uri}`), so there is nothing to unwrap there.
    const hasOwnDefaultExport =
        (typeof iconModule === 'object' || typeof iconModule === 'function') && iconModule !== null && 'default' in iconModule && Object.hasOwn(iconModule, 'default');
    const iconAsset: unknown = hasOwnDefaultExport ? iconModule.default : iconModule;

    // require() is typed `any` and the module shape depends on the platform (an asset ID or `{uri}` on native, `{default}` on web), so no runtime check can prove IconAsset here.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the only place the untyped require() results meet the typed return; the asset paths above are static.
    return iconAsset as IconAsset;
}

function getBankNameKey(bankName: string): BankNameKey | '' {
    const bank = ObjectUtils.typedEntries(CONST.BANK_NAMES).find(([, value]) => {
        const condensedValue = value.replaceAll(/\s/g, '');
        return (
            bankName === value ||
            bankName.includes(value) ||
            bankName.startsWith(value) ||
            bankName === condensedValue ||
            bankName.includes(condensedValue) ||
            bankName.startsWith(condensedValue)
        );
    });
    return bank?.[0] ?? '';
}

export {getBankIconAsset, getBankNameKey};
export type {BankIconParams};
