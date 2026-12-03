export const COLOR_SCHEME_STORAGE_KEY = 'deeply-color-scheme';

export const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)';

export const COLOR_SCHEME_SCRIPT = `try{var choice=localStorage.getItem('${COLOR_SCHEME_STORAGE_KEY}');if(choice==='dark'||(choice==='system'&&matchMedia('${SYSTEM_DARK_QUERY}').matches))document.documentElement.dataset.scheme='dark'}catch(error){}`;
