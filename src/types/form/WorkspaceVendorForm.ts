import type {ValueOf} from 'type-fest';

import type Form from './Form';

const INPUT_IDS = {
    VENDOR_NAME: 'vendorName',
} as const;

type InputID = ValueOf<typeof INPUT_IDS>;

type WorkspaceVendorForm = Form<
    InputID,
    {
        [INPUT_IDS.VENDOR_NAME]: string;
    }
>;

export type {WorkspaceVendorForm};
export default INPUT_IDS;
