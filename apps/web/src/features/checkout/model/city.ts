import { findMunicipality } from '@repo/shared';

export function cityName(code: string): string {
  const location = findMunicipality(code);
  return location ? `${location.name}, ${location.departmentName}` : '';
}
