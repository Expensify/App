import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';

import type {WithFullTransactionOrNotFoundProps} from '@pages/iou/request/step/withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from '@pages/iou/request/step/withWritableReportOrNotFound';

import type SCREENS from '@src/SCREENS';

type IOURequestStepConfirmationIncomingRouteName = typeof SCREENS.MONEY_REQUEST.STEP_CONFIRMATION | typeof SCREENS.MONEY_REQUEST.CREATE;

type IOURequestStepConfirmationProps = WithWritableReportOrNotFoundProps<IOURequestStepConfirmationIncomingRouteName> &
    WithFullTransactionOrNotFoundProps<IOURequestStepConfirmationIncomingRouteName> & {
        shouldHideHeader?: boolean;

        /** Whether the discard prompt of the page this confirmation is embedded in covers it, which keeps the inline inputs read-only */
        isDiscardModalVisible?: boolean;

        /** Reports whether the inline amount field holds input the draft can't show as the user's: a sign with no digits, or a currency the user picked */
        onUnsavedAmountInputChange?: (hasUnsavedInput: boolean) => void;

        /** Reports the field the user moved to, so the page this confirmation is embedded in can put the cursor back in it when its discard prompt is cancelled */
        onActiveFieldChange?: OnActiveFieldChange;

        /** Called when focus lands on any control of the form, which tells that page whether the user left the field they were typing in */
        onFormFocus?: () => void;
    };

// eslint-disable-next-line import/prefer-default-export
export type {IOURequestStepConfirmationProps};
