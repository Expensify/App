import {useEffect} from 'react';
import {BackHandler} from 'react-native';

import type UseBackButtonHandler from './types';

const useBackButtonHandler: UseBackButtonHandler = (onBackButtonPress) => {
    useEffect(() => {
        const subscription = BackHandler.addEventListener('hardwareBackPress', onBackButtonPress);
        return () => subscription.remove();
    }, [onBackButtonPress]);
};

export default useBackButtonHandler;
