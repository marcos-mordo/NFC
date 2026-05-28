import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth('JWT')
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Mis notificaciones (últimas 50)' })
  listMine(@CurrentUser('id') userId: string, @Query('limit') limit?: string) {
    return this.notifications.listMine(userId, limit ? Math.min(parseInt(limit, 10), 200) : 50);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Contador de notificaciones sin leer' })
  async unreadCount(@CurrentUser('id') userId: string) {
    const count = await this.notifications.unreadCount(userId);
    return { count };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Marcar notificación como leída' })
  read(@CurrentUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.notifications.markAsRead(userId, id);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Marcar todas como leídas' })
  readAll(@CurrentUser('id') userId: string) {
    return this.notifications.markAllAsRead(userId);
  }
}
