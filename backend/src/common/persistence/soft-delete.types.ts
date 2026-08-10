export type Clock = () => Date;

export interface SoftDeleteMutationResult {
  count: number;
}

export interface SoftDeleteDelegate<TEntity, TWhere extends object> {
  findFirst(args: { where: TWhere }): Promise<TEntity | null>;
  findMany(args: { where: TWhere }): Promise<TEntity[]>;
  updateMany(args: {
    where: TWhere;
    data: { deleted_at: Date | null };
  }): Promise<SoftDeleteMutationResult>;
}

export const systemClock: Clock = () => new Date();
