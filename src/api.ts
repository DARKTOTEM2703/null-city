const protocol=window.location.protocol==='https:'?'https':'http';
export const API_BASE=import.meta.env.DEV?`${protocol}://${window.location.hostname}:8080`:'';
