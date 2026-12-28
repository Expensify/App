import type CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {ComponentRef, ForwardedRef, RefObject} from 'react';
import type {View} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

type Source = ValueOf<typeof CONST.KYC_WALL_SOURCE>;

type DOMRectProperties = 'top' | 'bottom' | 'left' | 'right' | 'height' | 'x' | 'y';

type DomRect = Pick<DOMRect, DOMRectProperties>;

type AnchorPosition = {
    anchorPositionVertical: number;
    anchorPositionHorizontal: number;
};

type PaymentMethod = ValueOf<typeof CONST.PAYMENT_METHODS>;

type ContinueActionParams = {
    event?: PressEvent;
    iouPaymentType?: PaymentMethodType;
    /** The picked pay menu option: a payment method, an IOU payment type or a workspace policy ID */
    paymentMethod?: string;
    policy?: Policy;
    goBackRoute?: Route;
    personalBankAccountOnSuccessFallbackRoute?: Route;
};

type KYCWallProps = {
    /** Route for the Add Bank Account screen for a given navigation stack. Pass a function to defer building the route (e.g. its backTo) until the moment of the press. */
    addBankAccountRoute?: Route | (() => Route | undefined);

    /** Route for the Add Debit Card screen for a given navigation stack */
    addDebitCardRoute?: Route;

    /** Route for the KYC enable payments screen for a given navigation stack */
    enablePaymentsRoute: Route;

    /** Listen for window resize event on web */
    shouldListenForResize?: boolean;

    /** Wrapped components should be disabled, and not in spinner/loading state */
    isDisabled?: boolean;

    /** The source that triggered the KYC wall */
    source?: Source;

    /** When the button is opened via an IOU, ID for the chatReport that the IOU is linked to */
    chatReportID?: string;

    /** The IOU/Expense report we are paying */
    iouReport?: OnyxEntry<Report>;

    /** Where the popover should be positioned relative to the anchor points. */
    anchorAlignment?: AnchorAlignment;

    shouldIncludeDebitCard?: boolean;

    /** Receives the picked pay menu option: a payment method, an IOU payment type or a workspace policy ID */
    onSelectPaymentMethod?: (paymentMethod: string) => void;

    /** Returns the route to continue into after adding a personal bank account */
    getPersonalBankAccountOnSuccessFallbackRoute?: (paymentMethod: PaymentMethod) => Route | undefined;

    shouldShowPersonalBankAccountOption?: boolean;

    /** Callback for the end of the onContinue trigger on option selection */
    onSuccessfulKYC: (iouPaymentType?: PaymentMethodType, currentSource?: Source) => void | Promise<void>;

    /** Children to build the KYC */
    children: (continueAction: (params?: ContinueActionParams) => void, anchorRef: RefObject<ComponentRef<typeof View> | null>) => void;

    /** Reference to the KYCWall component */
    ref: ForwardedRef<KYCWallRef>;
};

type KYCWallRef = {
    continueAction?: (params: ContinueActionParams) => void;
};

export type {AnchorPosition, KYCWallRef, KYCWallProps, PaymentMethod, DomRect, PaymentMethodType, Source, ContinueActionParams};
