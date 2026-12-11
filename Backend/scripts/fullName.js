// Combine legacy first/last names into the single fullName field, with single spaces
const tidy = (part) => (typeof part === 'string' ? part.trim().replace(/\s+/g, ' ') : '');

export const buildFullName = ({ fullName, firstName, lastName } = {}) => {
  if (tidy(fullName)) return tidy(fullName);
  return [firstName, lastName].map(tidy).filter(Boolean).join(' ');
};
