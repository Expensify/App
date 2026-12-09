import type {OdooJournal} from '@src/types/onyx/Policy';

type UpdateOdooBillPaymentJournalParams = {
    policyID: string;
    billPaymentJournalID: OdooJournal['id'];
};

export default UpdateOdooBillPaymentJournalParams;
