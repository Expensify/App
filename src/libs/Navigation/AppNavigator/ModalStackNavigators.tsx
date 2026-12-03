import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import SCREENS from '@src/SCREENS';
import TravelCardCVV from '@src/pages/TravelCard/TravelCardCVV';
import IdentityVerification from '@src/pages/IdentityVerification';

const Stack = createStackNavigator();

/**
 * We need to ensure that the Identity Verification flow is handled as a modal
 * that replaces the previous screen or is popped correctly to avoid loops.
 */
function TravelCardModalNavigator() {
    return (
        <Stack.Navigator screenOptions={{headerShown: false}}>
            <Stack.Screen 
                name={SCREENS.TRAVEL_CARD.CVV} 
                component={TravelCardCVV} 
            />
            <Stack.Screen 
                name={SCREENS.IDENTITY_VERIFICATION} 
                component={IdentityVerification} 
                options={{
                    gestureEnabled: false,
                }}
            />
        </Stack.Navigator>
    );
}

export default TravelCardModalNavigator;