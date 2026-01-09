import { Module } from '@nestjs/common';
import { AuthProviderController } from './auth-provider.controller';
import { AuthProviderService } from './auth-provider.service';
import { AuthProviderRepo } from '@docmost/db/repos/auth-provider/auth-provider.repo';

@Module({
  controllers: [AuthProviderController],
  providers: [AuthProviderService, AuthProviderRepo],
  exports: [AuthProviderService],
})
export class AuthProviderModule {}
