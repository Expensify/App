import type {ComponentRef, RefObject} from 'react';
import type {FocusEvent, View} from 'react-native';

type UseCenterFocusedFieldResult = {
    /** For the view around the field, which is what gets centered */
    fieldRef: RefObject<ComponentRef<typeof View> | null>;

    /** For the field's focus, whose event names the input the keyboard opens for */
    centerField: (event: FocusEvent) => void;

    /** For a touch on the view around the field, which comes before its focus */
    prepareCentering: () => void;

    /** For a press inside that view that opens the keyboard for an input elsewhere, like the amount's currency button, as the list would follow that keyboard */
    stopCentering: () => void;
};

type UseCenterFocusedField = () => UseCenterFocusedFieldResult;

export default UseCenterFocusedField;
