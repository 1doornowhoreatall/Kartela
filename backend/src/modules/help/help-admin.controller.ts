import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { PlatformAdminRoute } from '../../common/decorators/platform-admin-route.decorator.js';
import { HelpService } from './help.service.js';
import { CreateHelpArticleDto } from './dto/create-help-article.dto.js';
import { UpdateHelpArticleDto } from './dto/update-help-article.dto.js';
import { CsrfGuard } from '../admin/guards/csrf.guard.js';

@Controller('admin/help')
@UseGuards(PlatformAdminGuard, CsrfGuard)
@PlatformAdminRoute()
export class HelpAdminController {
  constructor(private readonly helpService: HelpService) {}

  /**
   * Admin: list all help articles.
   */
  @Get()
  async findAll() {
    return this.helpService.findAllAdmin();
  }

  /**
   * Admin: get a single article by ID.
   */
  @Get(':id')
  async findById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.helpService.findById(id);
  }

  /**
   * Admin: create a new help article.
   */
  @Post()
  async create(@Body() dto: CreateHelpArticleDto) {
    return this.helpService.create(dto);
  }

  /**
   * Admin: update a help article.
   */
  @Patch(':id')
  async update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateHelpArticleDto) {
    return this.helpService.update(id, dto);
  }

  /**
   * Admin: delete a help article.
   */
  @Delete(':id')
  async delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.helpService.delete(id);
  }
}
