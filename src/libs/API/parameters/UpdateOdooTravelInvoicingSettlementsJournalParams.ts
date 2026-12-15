import type {OdooJournal} from '@src/types/onyx/Policy';

type UpdateOdooTravelInvoicingSettlementsJournalParams = {
    policyID: string;
    travelBillingSettlementsJournalID: OdooJournal['id'];
};

export default UpdateOdooTravelInvoicingSettlementsJournalParams;
