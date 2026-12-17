export interface DomainError<TCode extends string = string> {
  code: TCode;
  message: string;
}

export type PersistenceError = DomainError<'PERSISTENCE_ERROR'>;

export const persistenceError = (): PersistenceError => ({
  code: 'PERSISTENCE_ERROR',
  message: 'The data store is not available',
});
