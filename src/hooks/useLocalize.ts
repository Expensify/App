import type {LocaleContextProps} from '@components/LocaleContext';
import LocaleContext from '@components/LocaleContext';

import {useContext} from 'react';

export default function useLocalize(): LocaleContextProps {
    return useContext(LocaleContext);
}
