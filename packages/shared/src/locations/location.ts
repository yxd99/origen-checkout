import { DIVIPOLA } from './divipola.data';

export interface DepartmentData {
  code: string;
  name: string;
  municipalities: readonly (readonly [code: string, name: string])[];
}

export interface Department {
  code: string;
  name: string;
}

export interface Municipality {
  code: string;
  name: string;
}

export interface MunicipalityLocation extends Municipality {
  departmentCode: string;
  departmentName: string;
}

export const DEPARTMENTS: readonly Department[] = DIVIPOLA.map(({ code, name }) => ({
  code,
  name,
}));

const municipalitiesByDepartment = new Map<string, readonly Municipality[]>(
  DIVIPOLA.map((department) => [
    department.code,
    department.municipalities.map(([code, name]) => ({ code, name })),
  ]),
);

const locationsByCode = new Map<string, MunicipalityLocation>(
  DIVIPOLA.flatMap((department) =>
    department.municipalities.map(([code, name]) => [
      code,
      { code, name, departmentCode: department.code, departmentName: department.name },
    ]),
  ),
);

export const municipalitiesOf = (departmentCode: string): readonly Municipality[] =>
  municipalitiesByDepartment.get(departmentCode) ?? [];

export const findMunicipality = (code: string): MunicipalityLocation | undefined =>
  locationsByCode.get(code);

export const isMunicipalityCode = (code: string): boolean => locationsByCode.has(code);
