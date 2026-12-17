import { describe, expect, it } from '@jest/globals';

import { DEPARTMENTS, findMunicipality, isMunicipalityCode, municipalitiesOf } from '../location';

describe('DEPARTMENTS', () => {
  it('lists the 33 departments sorted by name', () => {
    const names = DEPARTMENTS.map((department) => department.name);

    expect(DEPARTMENTS).toHaveLength(33);
    expect(names).toEqual([...names].sort((left, right) => left.localeCompare(right, 'es-CO')));
    expect(names).toContain('Quindío');
    expect(names).toContain('Bogotá, D.C.');
  });
});

describe('municipalitiesOf', () => {
  it('returns the municipalities of a department sorted by name', () => {
    const quindio = municipalitiesOf('63');

    expect(quindio).toHaveLength(12);
    expect(quindio[0]).toEqual({ code: '63001', name: 'Armenia' });
    expect(quindio.map((municipality) => municipality.name)).toContain('Salento');
  });

  it('returns an empty list for an unknown department', () => {
    expect(municipalitiesOf('00')).toEqual([]);
  });
});

describe('findMunicipality', () => {
  it('resolves a municipality with its department', () => {
    expect(findMunicipality('63001')).toEqual({
      code: '63001',
      name: 'Armenia',
      departmentCode: '63',
      departmentName: 'Quindío',
    });
  });

  it('tells apart municipalities that share a name', () => {
    expect(findMunicipality('05059')).toMatchObject({
      name: 'Armenia',
      departmentName: 'Antioquia',
    });
  });

  it('returns undefined for an unknown code', () => {
    expect(findMunicipality('00000')).toBeUndefined();
  });
});

describe('isMunicipalityCode', () => {
  it('accepts DIVIPOLA codes and rejects anything else', () => {
    expect(isMunicipalityCode('11001')).toBe(true);
    expect(isMunicipalityCode('63999')).toBe(false);
    expect(isMunicipalityCode('6300')).toBe(false);
  });
});
