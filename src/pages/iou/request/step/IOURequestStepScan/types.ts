import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import type {WithWritableReportOrNotFoundProps} from '@pages/iou/request/step/withWritableReportOrNotFound';

import type SCREENS from '@src/SCREENS';
import type {ScanStepDraft} from '@src/selectors/TransactionDraft';
import type {ReceiptSource} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ScanTransactionKey} from './utils/getScanStepTransactionKey';

type IOURequestStepScanProps = WithCurrentUserPersonalDetailsProps &
    WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SCAN | typeof SCREENS.MONEY_REQUEST.CREATE> & {
        /** The few fields of the expense the Scan step renders from */
        draft: ScanStepDraft | undefined;

        /** Onyx key of the expense, for the parts of the Scan step that read all of it when they run */
        transactionKey: ScanTransactionKey;
    };

type ReceiptFile = {
    source: ReceiptSource;
    file?: FileObject;
    transactionID: string;
};

type ScanRoute = PlatformStackRouteProp<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SCAN | typeof SCREENS.MONEY_REQUEST.CREATE>;

export default IOURequestStepScanProps;
export type {ReceiptFile, ScanRoute};
