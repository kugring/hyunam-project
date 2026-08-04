import { type Clock, type SoftDeleteDelegate, systemClock } from './soft-delete.types';
import { activeWhere, deletedWhere } from './soft-delete.query';

export class SoftDeleteRepository<TEntity, TWhere extends object> {
  constructor(
    private readonly delegate: SoftDeleteDelegate<TEntity, TWhere>,
    private readonly clock: Clock = systemClock,
  ) {}

  findActiveById(id: bigint): Promise<TEntity | null> {
    return this.delegate.findFirst({
      where: activeWhere(this.idWhere(id)),
    });
  }

  findManyActive(where?: TWhere): Promise<TEntity[]> {
    return this.delegate.findMany({
      where: activeWhere(where),
    });
  }

  async softDeleteById(id: bigint): Promise<boolean> {
    const result = await this.delegate.updateMany({
      where: activeWhere(this.idWhere(id)),
      data: { deleted_at: this.clock() },
    });

    return this.singleRowChanged(result.count);
  }

  async restoreById(id: bigint): Promise<boolean> {
    const result = await this.delegate.updateMany({
      where: deletedWhere(this.idWhere(id)),
      data: { deleted_at: null },
    });

    return this.singleRowChanged(result.count);
  }

  private idWhere(id: bigint): TWhere {
    return { id } as TWhere;
  }

  private singleRowChanged(count: number): boolean {
    if (!Number.isInteger(count) || count < 0 || count > 1) {
      throw new Error(`SOFT_DELETE_UNEXPECTED_MUTATION_COUNT:${count}`);
    }

    return count === 1;
  }
}
