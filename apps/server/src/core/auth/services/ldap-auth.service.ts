import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { Client } from 'ldapts';
import { AuthProviderRepo } from '@docmost/db/repos/auth-provider/auth-provider.repo';
import { UserRepo } from '@docmost/db/repos/user/user.repo';
import { TokenService } from './token.service';
import { AuthProvider, User } from '@docmost/db/types/entity.types';
import { KyselyDB } from '@docmost/db/types/kysely.types';
import { InjectKysely } from 'nestjs-kysely';
import { executeTx } from '@docmost/db/utils';
import { nanoIdGen } from '../../../common/helpers';

interface LdapUserInfo {
  username: string;
  email?: string;
  name?: string;
  dn: string;
}

interface LdapEntryAttribute {
  type: string;
  values: string[];
}

interface LdapEntry {
  objectName: string;
  attributes: LdapEntryAttribute[];
}

@Injectable()
export class LdapAuthService {
  private readonly logger = new Logger(LdapAuthService.name);

  constructor(
    private authProviderRepo: AuthProviderRepo,
    private userRepo: UserRepo,
    private tokenService: TokenService,
    @InjectKysely() private readonly db: KyselyDB,
  ) {}

  /**
   * Authenticate user with LDAP/AD
   */
  async authenticate(
    email: string,
    password: string,
    workspaceId: string,
  ): Promise<string> {
    // Get enabled LDAP provider
    const providers = await this.authProviderRepo.findByWorkspaceId(
      workspaceId,
    );
    const ldapProvider = providers.find(
      (p) =>
        (p.type === 'ldap' || p.type === 'ad') &&
        p.isEnabled &&
        !p.deletedAt,
    );

    if (!ldapProvider) {
      throw new UnauthorizedException(
        'LDAP/AD is not enabled for this workspace',
      );
    }

    // Validate LDAP configuration
    if (
      !ldapProvider.ldapUrl ||
      !ldapProvider.ldapBindDn ||
      !ldapProvider.ldapBindPassword
    ) {
      throw new UnauthorizedException(
        'LDAP/AD configuration is incomplete',
      );
    }

    try {
      // Search for user in LDAP
      const ldapUser = await this.searchLdapUser(
        ldapProvider,
        email,
        password,
      );

      if (!ldapUser) {
        throw new UnauthorizedException('Invalid LDAP/AD credentials');
      }

      // Get or create user in Docmost
      let user = await this.userRepo.findByEmail(email, workspaceId);

      if (!user) {
        // Create new user from LDAP info
        if (ldapProvider.allowSignup) {
          user = await this.createUserFromLdap(
            ldapUser,
            workspaceId,
          );
        } else {
          throw new UnauthorizedException(
            'User does not exist and signup is disabled',
          );
        }
      } else if (user.deletedAt) {
        throw new UnauthorizedException('User account is disabled');
      }

      // Update last login
      await this.userRepo.updateLastLogin(user.id, workspaceId);

      // Generate token
      return this.tokenService.generateAccessToken(user);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`LDAP authentication failed: ${errorMessage}`);
      throw new UnauthorizedException('LDAP/AD authentication failed');
    }
  }

  /**
   * Search for user in LDAP and verify credentials
   */
  private async searchLdapUser(
    provider: AuthProvider,
    email: string,
    password: string,
  ): Promise<LdapUserInfo | null> {
    const client = new Client({
      url: provider.ldapUrl,
      timeout: 10000,
      tlsOptions: provider.ldapTlsEnabled
        ? {
            rejectUnauthorized: false,
          }
        : undefined,
    });

    try {
      // Connect and bind with service account
      await client.bind(provider.ldapBindDn, provider.ldapBindPassword);

      // Search for user
      const searchFilter = this.buildSearchFilter(
        provider.ldapUserSearchFilter,
        email,
      );

      const searchResult = await client.search(
        provider.ldapBaseDn || '',
        {
          filter: searchFilter,
          scope: 'sub',
          attributes: ['mail', 'cn', 'displayName', 'uid', 'sAMAccountName'],
        },
      );

      const searchEntries = searchResult.searchEntries || [];
      if (!searchEntries || searchEntries.length === 0) {
        this.logger.warn(
          `User ${email} not found in LDAP with filter: ${searchFilter}`,
        );
        return null;
      }

      const ldapEntry = searchEntries[0];
      const userDn = ldapEntry.objectName as string;

      // Try to bind as the user to verify password
      const userClient = new Client({
        url: provider.ldapUrl,
        timeout: 10000,
        tlsOptions: provider.ldapTlsEnabled
          ? {
              rejectUnauthorized: false,
            }
          : undefined,
      });

      try {
        await userClient.bind(userDn, password);
        // Password is correct!

        return {
          username: email,
          email: this.extractAttribute(ldapEntry, 'mail') || email,
          name:
            this.extractAttribute(ldapEntry, 'displayName') ||
            this.extractAttribute(ldapEntry, 'cn') ||
            email,
          dn: userDn,
        };
      } catch (bindError) {
        const errorMessage = bindError instanceof Error ? bindError.message : String(bindError);
        this.logger.warn(
          `Password verification failed for user ${email}: ${errorMessage}`,
        );
        return null;
      } finally {
        await userClient.unbind();
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`LDAP search error: ${errorMessage}`);
      throw error;
    } finally {
      await client.unbind();
    }
  }

  /**
   * Build LDAP search filter from template
   */
  private buildSearchFilter(template: string, username: string): string {
    if (!template) {
      // Default filter for AD users
      return `(&(objectClass=user)(sAMAccountName=${this.escapeLdapFilter(username)}))`;
    }

    return template.replaceAll('{{username}}', this.escapeLdapFilter(username));
  }

  /**
   * Escape special characters in LDAP filter
   */
  private escapeLdapFilter(input: string): string {
    return input
      .replaceAll('*', String.raw`\2a`)
      .replaceAll('(', String.raw`\28`)
      .replaceAll(')', String.raw`\29`)
      .replaceAll('\\', String.raw`\5c`)
      .replaceAll('\0', String.raw`\00`);
  }

  /**
   * Extract attribute value from LDAP entry
   */
  private extractAttribute(
    entry: any,
    attributeName: string,
  ): string | undefined {
    const attrs = entry.attributes;
    if (!attrs) return undefined;

    const attr = attrs.find(
      (a: any) => a.type.toLowerCase() === attributeName.toLowerCase(),
    );
    if (!attr || !attr.values || attr.values.length === 0) return undefined;

    return attr.values[0];
  }

  /**
   * Create a new user from LDAP info
   */
  private async createUserFromLdap(
    ldapUser: LdapUserInfo,
    workspaceId: string,
  ): Promise<User> {
    return executeTx(this.db, async (tx) => {
      const userId = nanoIdGen();

      // User has no password set (LDAP authenticated)
      await tx
        .insertInto('users')
        .values({
          id: userId,
          email: ldapUser.email,
          name: ldapUser.name,
          workspaceId,
          password: '', // LDAP users don't have local passwords
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .execute();

      return this.userRepo.findById(userId, workspaceId);
    });
  }
}
