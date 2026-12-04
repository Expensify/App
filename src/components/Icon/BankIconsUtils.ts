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
    const iconMappings = {
        [CONST.BANK_NAMES.EXPENSIFY]: isCard ? require<IconAsset>('@assets/images/cardicons/expensify-card-dark.svg') : require<IconAsset>('@assets/images/bank-icons/expensify.svg'),
        [CONST.BANK_NAMES.AMERICAN_EXPRESS]: isCard
            ? require<IconAsset>('@assets/images/cardicons/american-express.svg')
            : require<IconAsset>('@assets/images/bank-icons/american-express.svg'),
        [CONST.BANK_NAMES.BANK_OF_AMERICA]: isCard ? require<IconAsset>('@assets/images/cardicons/bank-of-america.svg') : require<IconAsset>('@assets/images/bank-icons/bank-of-america.svg'),
        [CONST.BANK_NAMES.BB_T]: isCard ? require<IconAsset>('@assets/images/cardicons/bb-t.svg') : require<IconAsset>('@assets/images/bank-icons/bb-t.svg'),
        [CONST.BANK_NAMES.CAPITAL_ONE]: isCard ? require<IconAsset>('@assets/images/cardicons/capital-one.svg') : require<IconAsset>('@assets/images/bank-icons/capital-one.svg'),
        [CONST.BANK_NAMES.CHASE]: isCard ? require<IconAsset>('@assets/images/cardicons/chase.svg') : require<IconAsset>('@assets/images/bank-icons/chase.svg'),
        [CONST.BANK_NAMES.CHARLES_SCHWAB]: isCard ? require<IconAsset>('@assets/images/cardicons/charles-schwab.svg') : require<IconAsset>('@assets/images/bank-icons/charles-schwab.svg'),
        [CONST.BANK_NAMES.CITIBANK]: isCard ? require<IconAsset>('@assets/images/cardicons/citibank.svg') : require<IconAsset>('@assets/images/bank-icons/citibank.svg'),
        [CONST.BANK_NAMES.CITIZENS_BANK]: isCard ? require<IconAsset>('@assets/images/cardicons/citizens.svg') : require<IconAsset>('@assets/images/bank-icons/citizens-bank.svg'),
        [CONST.BANK_NAMES.DISCOVER]: isCard ? require<IconAsset>('@assets/images/cardicons/discover.svg') : require<IconAsset>('@assets/images/bank-icons/discover.svg'),
        [CONST.BANK_NAMES.FIDELITY]: isCard ? require<IconAsset>('@assets/images/cardicons/fidelity.svg') : require<IconAsset>('@assets/images/bank-icons/fidelity.svg'),
        [CONST.BANK_NAMES.GENERIC_BANK]: isCard
            ? require<IconAsset>('@assets/images/cardicons/generic-bank-card.svg')
            : require<IconAsset>('@assets/images/bank-icons/generic-bank-account.svg'),
        [CONST.BANK_NAMES.HUNTINGTON_BANK]: isCard ? require<IconAsset>('@assets/images/cardicons/huntington-bank.svg') : require<IconAsset>('@assets/images/bank-icons/huntington-bank.svg'),
        [CONST.BANK_NAMES.HUNTINGTON_NATIONAL]: isCard
            ? require<IconAsset>('@assets/images/cardicons/huntington-bank.svg')
            : require<IconAsset>('@assets/images/bank-icons/huntington-bank.svg'),
        [CONST.BANK_NAMES.NAVY_FEDERAL_CREDIT_UNION]: isCard
            ? require<IconAsset>('@assets/images/cardicons/navy-federal-credit-union.svg')
            : require<IconAsset>('@assets/images/bank-icons/navy-federal-credit-union.svg'),
        [CONST.BANK_NAMES.PNC]: isCard ? require<IconAsset>('@assets/images/cardicons/pnc.svg') : require<IconAsset>('@assets/images/bank-icons/pnc.svg'),
        [CONST.BANK_NAMES.REGIONS_BANK]: isCard ? require<IconAsset>('@assets/images/cardicons/regions-bank.svg') : require<IconAsset>('@assets/images/bank-icons/regions-bank.svg'),
        [CONST.BANK_NAMES.SUNTRUST]: isCard ? require<IconAsset>('@assets/images/cardicons/suntrust.svg') : require<IconAsset>('@assets/images/bank-icons/suntrust.svg'),
        [CONST.BANK_NAMES.TD_BANK]: isCard ? require<IconAsset>('@assets/images/cardicons/td-bank.svg') : require<IconAsset>('@assets/images/bank-icons/td-bank.svg'),
        [CONST.BANK_NAMES.US_BANK]: isCard ? require<IconAsset>('@assets/images/cardicons/us-bank.svg') : require<IconAsset>('@assets/images/bank-icons/us-bank.svg'),
        [CONST.BANK_NAMES.USAA]: isCard ? require<IconAsset>('@assets/images/cardicons/usaa.svg') : require<IconAsset>('@assets/images/bank-icons/usaa.svg'),
    } as const;

    // Fallback to generic bank/card icon
    const iconModule =
        iconMappings[bankValue] ||
        (isCard ? require<IconAsset>('@assets/images/cardicons/generic-bank-card.svg') : require<IconAsset>('@assets/images/bank-icons/generic-bank-account.svg'));
    return iconModule;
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
export type {BankName, BankIconParams};
