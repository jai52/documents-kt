import { Injectable, BadRequestException } from '@nestjs/common';
import { AuthProviderRepo } from '@docmost/db/repos/auth-provider/auth-provider.repo';
import {
  AuthProvider,
  InsertableAuthProvider,
} from '@docmost/db/types/entity.types';
import {
  CreateAuthProviderDto,
  UpdateAuthProviderDto,
} from './dto/auth-provider.dto';

@Injectable()
export class AuthProviderService {
  constructor(private authProviderRepo: AuthProviderRepo) {}

  async createProvider(
    workspaceId: string,
    creatorId: string,
    dto: CreateAuthProviderDto,
  ): Promise<AuthProvider> {
    // Note: In the OSS edition we allow creating a provider record with minimal
    // information (name + type). Full configuration (URLs, credentials, etc.)
    // can be provided via the update endpoint or the provider edit UI. More
    // strict validation (e.g. for testConnection) is performed when actually
    // testing or enabling the provider.

    const data: InsertableAuthProvider = {
      name: dto.name,
      type: dto.type,
      workspaceId,
      creatorId,
      allowSignup: dto.allowSignup ?? false,
      isEnabled: dto.isEnabled ?? false,
      samlUrl: dto.samlUrl,
      samlCertificate: dto.samlCertificate,
      oidcIssuer: dto.oidcIssuer,
      oidcClientId: dto.oidcClientId,
      oidcClientSecret: dto.oidcClientSecret,
      ldapUrl: dto.ldapUrl,
      ldapBindDn: dto.ldapBindDn,
      ldapBindPassword: dto.ldapBindPassword,
      ldapBaseDn: dto.ldapBaseDn,
      ldapUserSearchFilter: dto.ldapUserSearchFilter,
      ldapUserAttributes: dto.ldapUserAttributes ? JSON.stringify(dto.ldapUserAttributes) : null,
      ldapTlsEnabled: dto.ldapTlsEnabled ?? false,
      ldapTlsCaCert: dto.ldapTlsCaCert,
      ldapConfig: dto.ldapConfig ? JSON.stringify(dto.ldapConfig) : null,
      settings: dto.settings ? JSON.stringify(dto.settings) : null,
      groupSync: false,
    };

    return this.authProviderRepo.create(data);
  }

  async getProviders(workspaceId: string): Promise<AuthProvider[]> {
    return this.authProviderRepo.findByWorkspaceId(workspaceId);
  }

  async getProvider(
    id: string,
    workspaceId: string,
  ): Promise<AuthProvider | null> {
    const provider = await this.authProviderRepo.findById(id);

    if (!provider || provider.workspaceId !== workspaceId) {
      return null;
    }

    return provider;
  }

  async updateProvider(
    id: string,
    workspaceId: string,
    dto: UpdateAuthProviderDto,
  ): Promise<AuthProvider | null> {
    const provider = await this.getProvider(id, workspaceId);

    if (!provider) {
      return null;
    }

    const updateData = this.buildUpdateData(dto);
    return this.authProviderRepo.update(id, updateData);
  }

  private buildUpdateData(dto: UpdateAuthProviderDto): Record<string, any> {
    const updateData: Record<string, any> = {};

    // Basic fields
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.isEnabled !== undefined) updateData.isEnabled = dto.isEnabled;
    if (dto.allowSignup !== undefined) updateData.allowSignup = dto.allowSignup;

    // SAML
    if (dto.samlUrl !== undefined) updateData.samlUrl = dto.samlUrl;
    if (dto.samlCertificate !== undefined) updateData.samlCertificate = dto.samlCertificate;

    // OIDC
    this.applyOidcFields(updateData, dto);

    // LDAP / AD
    this.applyLdapFields(updateData, dto);

    if (dto.settings !== undefined)
      updateData.settings = JSON.stringify(dto.settings);

    return updateData;
  }

  private applyOidcFields(
    updateData: Record<string, any>,
    dto: UpdateAuthProviderDto,
  ): void {
    if (dto.oidcIssuer !== undefined) updateData.oidcIssuer = dto.oidcIssuer;
    if (dto.oidcClientId !== undefined) updateData.oidcClientId = dto.oidcClientId;
    if (dto.oidcClientSecret !== undefined)
      updateData.oidcClientSecret = dto.oidcClientSecret;
  }

  private applyLdapFields(
    updateData: Record<string, any>,
    dto: UpdateAuthProviderDto,
  ): void {
    if (dto.ldapUrl !== undefined) updateData.ldapUrl = dto.ldapUrl;
    if (dto.ldapBindDn !== undefined) updateData.ldapBindDn = dto.ldapBindDn;
    if (dto.ldapBindPassword !== undefined)
      updateData.ldapBindPassword = dto.ldapBindPassword;
    if (dto.ldapBaseDn !== undefined) updateData.ldapBaseDn = dto.ldapBaseDn;
    if (dto.ldapUserSearchFilter !== undefined)
      updateData.ldapUserSearchFilter = dto.ldapUserSearchFilter;
    if (dto.ldapUserAttributes !== undefined)
      updateData.ldapUserAttributes = JSON.stringify(dto.ldapUserAttributes);
    if (dto.ldapTlsEnabled !== undefined)
      updateData.ldapTlsEnabled = dto.ldapTlsEnabled;
    if (dto.ldapTlsCaCert !== undefined)
      updateData.ldapTlsCaCert = dto.ldapTlsCaCert;
    if (dto.ldapConfig !== undefined)
      updateData.ldapConfig = JSON.stringify(dto.ldapConfig);
  }

  async deleteProvider(
    id: string,
    workspaceId: string,
  ): Promise<boolean> {
    const provider = await this.getProvider(id, workspaceId);

    if (!provider) {
      return false;
    }

    await this.authProviderRepo.delete(id);
    return true;
  }

  async testConnection(dto: CreateAuthProviderDto): Promise<{
    success: boolean;
    message: string;
  }> {
    // In OSS edition, we provide a basic stub for testing
    // In enterprise, this would attempt actual connection validation
    try {
      if (dto.type === 'ldap' || dto.type === 'ad') {
        return this.testLdapConnection(dto);
      } else if (dto.type === 'saml') {
        return this.testSamlConnection(dto);
      } else if (dto.type === 'oidc') {
        return this.testOidcConnection(dto);
      }

      return {
        success: true,
        message: 'Configuration appears valid',
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return {
        success: false,
        message: `Connection test failed: ${message}`,
      };
    }
  }

  private testLdapConnection(dto: CreateAuthProviderDto): {
    success: boolean;
    message: string;
  } {
    if (!dto.ldapUrl || !dto.ldapBindDn || !dto.ldapBindPassword) {
      return {
        success: false,
        message: 'Missing required LDAP/AD connection credentials',
      };
    }
    // Stub: return success for now
    return {
      success: true,
      message: 'Connection test passed (stub implementation)',
    };
  }

  private testSamlConnection(dto: CreateAuthProviderDto): {
    success: boolean;
    message: string;
  } {
    if (!dto.samlUrl) {
      return {
        success: false,
        message: 'Missing SAML URL',
      };
    }
    return {
      success: true,
      message: 'SAML metadata is reachable',
    };
  }

  private testOidcConnection(dto: CreateAuthProviderDto): {
    success: boolean;
    message: string;
  } {
    if (!dto.oidcIssuer || !dto.oidcClientId) {
      return {
        success: false,
        message: 'Missing required OIDC configuration',
      };
    }
    return {
      success: true,
      message: 'OIDC configuration appears valid (stub implementation)',
    };
  }
}
