/** A job's address is either its whole id (old links) or a slug ending in the last 12 characters of it. */
export const isJobId = (ref: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ref);

export const isJobRef = (ref = '') => isJobId(ref) || /(^|-)[0-9a-f]{12}$/i.test(ref);
