export const COLOR_SCHEME_STORAGE_KEY = 'deeply-color-scheme';

export const COLOR_SCHEME_SCRIPT = `try{if(localStorage.getItem('${COLOR_SCHEME_STORAGE_KEY}')==='dark')document.documentElement.dataset.scheme='dark'}catch(error){}`;
