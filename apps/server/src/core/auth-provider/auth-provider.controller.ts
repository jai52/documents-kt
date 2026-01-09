import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthProviderService } from './auth-provider.service';
import { CreateAuthProviderDto, UpdateAuthProviderDto } from './dto/auth-provider.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { AuthWorkspace } from '../../common/decorators/auth-workspace.decorator';
import { User, Workspace } from '@docmost/db/types/entity.types';

@UseGuards(JwtAuthGuard)
@Controller('sso')
export class AuthProviderController {
  constructor(private authProviderService: AuthProviderService) {}

  @HttpCode(HttpStatus.CREATED)
  @Post('create')
  async createProvider(
    @Body() dto: CreateAuthProviderDto,
    @AuthUser() authUser: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    return this.authProviderService.createProvider(
      workspace.id,
      authUser.id,
      dto,
    );
  }

  @HttpCode(HttpStatus.OK)
  @Get('list')
  async getProviders(@AuthWorkspace() workspace: Workspace) {
    return this.authProviderService.getProviders(workspace.id);
  }

  @HttpCode(HttpStatus.OK)
  @Get(':id')
  async getProvider(
    @Param('id') id: string,
    @AuthWorkspace() workspace: Workspace,
  ) {
    const provider = await this.authProviderService.getProvider(
      id,
      workspace.id,
    );

    if (!provider) {
      return {
        error: 'Provider not found',
      };
    }

    return provider;
  }

  @HttpCode(HttpStatus.OK)
  @Put(':id')
  async updateProvider(
    @Param('id') id: string,
    @Body() dto: UpdateAuthProviderDto,
    @AuthWorkspace() workspace: Workspace,
  ) {
    const updated = await this.authProviderService.updateProvider(
      id,
      workspace.id,
      dto,
    );

    if (!updated) {
      return {
        error: 'Provider not found',
      };
    }

    return updated;
  }

  @HttpCode(HttpStatus.OK)
  @Delete(':id')
  async deleteProvider(
    @Param('id') id: string,
    @AuthWorkspace() workspace: Workspace,
  ) {
    const deleted = await this.authProviderService.deleteProvider(
      id,
      workspace.id,
    );

    if (!deleted) {
      return {
        error: 'Provider not found',
      };
    }

    return {
      message: 'Provider deleted successfully',
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('test-connection')
  async testConnection(@Body() dto: CreateAuthProviderDto) {
    return this.authProviderService.testConnection(dto);
  }
}
