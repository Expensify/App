import type {ComponentRef, ForwardedRef} from 'react';
import type {View, ViewProps} from 'react-native';

type FormElementProps = ViewProps & {
    ref?: ForwardedRef<ComponentRef<typeof View>>;
};

export default FormElementProps;
