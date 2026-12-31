import type AddBodyClass from './types';

const addBodyClass: AddBodyClass = (className) => {
    document.body.classList.add(className);
    return () => {
        document.body.classList.remove(className);
    };
};

export default addBodyClass;
