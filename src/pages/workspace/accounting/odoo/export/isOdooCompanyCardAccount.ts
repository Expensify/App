import CONST from '@src/CONST';
import type {OdooAccount} from '@src/types/onyx/Policy';

/**
 * Whether company card journal entries can credit this Odoo account: a credit card or bank and cash account,
 * or a current liability Odoo can reconcile, which works as a clearing account.
 */
function isOdooCompanyCardAccount(account: OdooAccount): boolean {
    if (account.type === CONST.ODOO_ACCOUNT_TYPE.CREDIT_CARD || account.type === CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH) {
        return true;
    }
    return account.type === CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES && account.isReconcilable;
}

export default isOdooCompanyCardAccount;
