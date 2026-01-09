import { Injectable } from '@nestjs/common';
import { InjectKysely } from 'nestjs-kysely';
import { KyselyDB } from '../../types/kysely.types';
import {
  AuthProvider,
  InsertableAuthProvider,
  UpdatableAuthProvider,
} from '@docmost/db/types/entity.types';

@Injectable()
export class AuthProviderRepo {
  constructor(@InjectKysely() private readonly db: KyselyDB) {}

  async create(data: InsertableAuthProvider): Promise<AuthProvider> {
    const result = await this.db
      .insertInto('authProviders')
      .values(data)
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async findById(id: string): Promise<AuthProvider | undefined> {
    return this.db
      .selectFrom('authProviders')
      .selectAll()
      .where('id', '=', id)
      .where('deletedAt', 'is', null)
      .executeTakeFirst();
  }

  async findByWorkspaceId(workspaceId: string): Promise<AuthProvider[]> {
    return this.db
      .selectFrom('authProviders')
      .selectAll()
      .where('workspaceId', '=', workspaceId)
      .where('deletedAt', 'is', null)
      .execute();
  }

  async update(
    id: string,
    data: UpdatableAuthProvider,
  ): Promise<AuthProvider | undefined> {
    return this.db
      .updateTable('authProviders')
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where('id', '=', id)
      .where('deletedAt', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  async delete(id: string): Promise<void> {
    await this.db
      .updateTable('authProviders')
      .set({ deletedAt: new Date() })
      .where('id', '=', id)
      .execute();
  }

  async deleteByWorkspace(workspaceId: string): Promise<void> {
    await this.db
      .updateTable('authProviders')
      .set({ deletedAt: new Date() })
      .where('workspaceId', '=', workspaceId)
      .execute();
  }
}
