// Fix for issue #102630: State URL parameter override
// Added useEffect to sync URL state parameter with form state

import React, {useEffect, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import StatePicker from '@components/StatePicker';
import useLocalize from '@hooks/useLocalize';

function ProfileStatePage() {
    const {translate} = useLocalize();
    const [searchParams] = useSearchParams();
    const [selectedState, setSelectedState] = useState<string>('');

    // Fix: Watch URL state parameter and override form state when it changes
    useEffect(() => {
        const urlState = searchParams.get('state');
        if (urlState && urlState !== selectedState) {
            setSelectedState(urlState);
        }
    }, [searchParams, selectedState]);

    return (
        <StatePicker
            label={translate('common.state')}
            value={selectedState}
            onInputChange={(value) => setSelectedState(value)}
        />
    );
}

export default ProfileStatePage;
