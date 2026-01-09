import { IsNotEmpty, IsString, IsEnum, IsOptional, IsBoolean } from 'class-validator';

export class CreateAuthProviderDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEnum(['saml', 'oidc', 'ldap', 'ad', 'google'])
  type: 'saml' | 'oidc' | 'ldap' | 'ad' | 'google';

  @IsOptional()
  @IsBoolean()
  allowSignup?: boolean;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  // SAML
  @IsOptional()
  @IsString()
  samlUrl?: string;

  @IsOptional()
  @IsString()
  samlCertificate?: string;

  // OIDC
  @IsOptional()
  @IsString()
  oidcIssuer?: string;

  @IsOptional()
  @IsString()
  oidcClientId?: string;

  @IsOptional()
  @IsString()
  oidcClientSecret?: string;

  // LDAP / AD
  @IsOptional()
  @IsString()
  ldapUrl?: string;

  @IsOptional()
  @IsString()
  ldapBindDn?: string;

  @IsOptional()
  @IsString()
  ldapBindPassword?: string;

  @IsOptional()
  @IsString()
  ldapBaseDn?: string;

  @IsOptional()
  @IsString()
  ldapUserSearchFilter?: string;

  @IsOptional()
  ldapUserAttributes?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  ldapTlsEnabled?: boolean;

  @IsOptional()
  @IsString()
  ldapTlsCaCert?: string;

  @IsOptional()
  ldapConfig?: Record<string, unknown>;

  // Generic settings
  @IsOptional()
  settings?: Record<string, unknown>;
}

export class UpdateAuthProviderDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  allowSignup?: boolean;

  // SAML
  @IsOptional()
  @IsString()
  samlUrl?: string;

  @IsOptional()
  @IsString()
  samlCertificate?: string;

  // OIDC
  @IsOptional()
  @IsString()
  oidcIssuer?: string;

  @IsOptional()
  @IsString()
  oidcClientId?: string;

  @IsOptional()
  @IsString()
  oidcClientSecret?: string;

  // LDAP / AD
  @IsOptional()
  @IsString()
  ldapUrl?: string;

  @IsOptional()
  @IsString()
  ldapBindDn?: string;

  @IsOptional()
  @IsString()
  ldapBindPassword?: string;

  @IsOptional()
  @IsString()
  ldapBaseDn?: string;

  @IsOptional()
  @IsString()
  ldapUserSearchFilter?: string;

  @IsOptional()
  ldapUserAttributes?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  ldapTlsEnabled?: boolean;

  @IsOptional()
  @IsString()
  ldapTlsCaCert?: string;

  @IsOptional()
  ldapConfig?: Record<string, unknown>;

  // Generic settings
  @IsOptional()
  settings?: Record<string, unknown>;
}
