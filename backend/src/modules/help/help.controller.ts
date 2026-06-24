import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { HelpService } from './help.service.js';

@Controller('help')
export class HelpController {
  constructor(private readonly helpService: HelpService) {}

  /**
   * Public: get all published articles grouped by category.
   */
  @Get()
  @Public()
  async findAll() {
    return this.helpService.findAll();
  }

  /**
   * Public: get a single published article by slug.
   */
  @Get(':slug')
  @Public()
  async findBySlug(@Param('slug') slug: string) {
    return this.helpService.findBySlug(slug);
  }
}
