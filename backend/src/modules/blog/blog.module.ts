import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module.js';
import { BlogService } from './blog.service.js';
import { BlogController } from './blog.controller.js';
import { BlogAdminController } from './blog-admin.controller.js';

@Module({
  imports: [AdminModule],
  controllers: [BlogController, BlogAdminController],
  providers: [BlogService],
  exports: [BlogService],
})
export class BlogModule {}
