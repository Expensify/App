import type {CountExportDate} from '@src/types/onyx/Policy';

type UpdateCountExportDateParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Which date the bills exported to COUNT carry. */
    value: CountExportDate;
};

export default UpdateCountExportDateParams;
