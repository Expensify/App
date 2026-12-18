import type {AnchorType} from '@components/PopoverProvider/types';

import type {FocusTrapProps} from 'focus-trap-react';
import type {RefObject} from 'react';

type FocusTrapOptions = Exclude<FocusTrapProps['focusTrapOptions'], undefined>;

type FocusTrapForModalProps = {
    children: React.ReactNode;
    active: boolean;
    initialFocus?: FocusTrapOptions['initialFocus'];
    shouldPreventScroll?: boolean;
    shouldReturnFocus?: boolean;

    /** Whether a click outside or Escape releases focus. A modal that ignores both keeps focus instead. */
    shouldDeactivateOnOutsideInteraction?: boolean;

    /**
     * The element that opened this trap, a popover's anchor. Only consulted when `document.activeElement`
     * is `body` at activation time: triggers that blur themselves to avoid a focus ring (the FAB, the composer
     * "+") leave nothing to infer the launcher from, so both the dismiss-time focus return and the nav-back
     * restore have no target. Pass the same ref the popover already uses to position itself.
     *
     * Deliberately covers every anchor shape in use (`View`, `Text`, `TextInput`, DOM element): the trap narrows it with
     * `instanceof HTMLElement` anyway, so a ref it cannot use is simply ignored rather than rejected.
     */
    launcherRef?: RefObject<AnchorType>;
};

export default FocusTrapForModalProps;
