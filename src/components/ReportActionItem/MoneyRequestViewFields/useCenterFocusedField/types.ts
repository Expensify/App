import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type UseCenterFocusedFieldResult = {
    /** For the view around the field, which is what gets centered */
    fieldRef: RefObject<ComponentRef<typeof View> | null>;

    /** For the field's focus */
    centerField: () => void;
};

type UseCenterFocusedField = () => UseCenterFocusedFieldResult;

export default UseCenterFocusedField;
