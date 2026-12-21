import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { BlogService } from './blog.service.js';
import { CreateBlogPostDto } from './dto/create-blog-post.dto.js';
import { UpdateBlogPostDto } from './dto/update-blog-post.dto.js';
import { PlatformAdminGuard } from '../admin/guards/platform-admin.guard.js';
import { PlatformAdminRoute } from '../../common/decorators/platform-admin-route.decorator.js';
import { CsrfGuard } from '../admin/guards/csrf.guard.js';

@Controller('admin/blog')
@UseGuards(PlatformAdminGuard, CsrfGuard)
@PlatformAdminRoute()
export class BlogAdminController {
  constructor(private readonly blogService: BlogService) {}

  /**
   * Admin: list all blog posts (including unpublished).
   */
  @Get()
  async findAll() {
    return this.blogService.findAllAdmin();
  }

  /**
   * Admin: get a single blog post by ID.
   */
  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.blogService.findById(id);
  }

  /**
   * Admin: create a new blog post.
   */
  @Post()
  async create(@Body() dto: CreateBlogPostDto) {
    return this.blogService.create(dto);
  }

  /**
   * Admin: update an existing blog post.
   */
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateBlogPostDto) {
    return this.blogService.update(id, dto);
  }

  /**
   * Admin: delete a blog post.
   */
  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.blogService.delete(id);
  }
}
