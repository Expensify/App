import {Alert as AlertRN} from 'react-native';

import type Alert from './types';

const alert: Alert = (...args) => AlertRN.alert(...args);

export default alert;
