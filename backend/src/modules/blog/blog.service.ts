import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateBlogPostDto } from './dto/create-blog-post.dto.js';
import { UpdateBlogPostDto } from './dto/update-blog-post.dto.js';

@Injectable()
export class BlogService {
  private readonly logger = new Logger(BlogService.name);

  constructor(private readonly prisma: PrismaService) {}

  private slugify(title: string): string {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  /** Public: list published blog posts */
  async findAll() {
    return this.prisma.runWithoutRls(async (tx) => {
      const data = await tx.blogPost.findMany({
        where: { published: true },
        select: { id: true, title: true, slug: true, excerpt: true, category: true,
          image_url: true, featured: true, author_name: true, created_at: true },
        orderBy: { created_at: 'desc' },
      });
      return { data };
    });
  }

  /** Admin: list all blog posts */
  async findAllAdmin() {
    return this.prisma.runWithoutRls(async (tx) => {
      const data = await tx.blogPost.findMany({ orderBy: { created_at: 'desc' } });
      return { data, meta: { total: data.length } };
    });
  }

  /** Public: find published post by slug */
  async findBySlug(slug: string) {
    return this.prisma.runWithoutRls(async (tx) => {
      const post = await tx.blogPost.findUnique({ where: { slug } });
      if (!post || !post.published) throw new NotFoundException('Blog post not found');
      return { data: post };
    });
  }

  /** Admin: find by ID */
  async findById(id: string) {
    return this.prisma.runWithoutRls(async (tx) => {
      const post = await tx.blogPost.findUnique({ where: { id } });
      if (!post) throw new NotFoundException(`Blog post with ID ${id} not found`);
      return { data: post };
    });
  }

  /** Admin: create */
  async create(dto: CreateBlogPostDto) {
    return this.prisma.runWithoutRls(async (tx) => {
      const slug = dto.slug || this.slugify(dto.title);
      const post = await tx.blogPost.create({
        data: {
          title: dto.title, slug, content: dto.content,
          excerpt: dto.excerpt ?? null, category: dto.category ?? null,
          image_url: dto.image_url ?? null, author_name: dto.author_name ?? null,
          published: dto.published ?? false, featured: dto.featured ?? false,
        },
      });
      return { data: post };
    });
  }

  /** Admin: update */
  async update(id: string, dto: UpdateBlogPostDto) {
    return this.prisma.runWithoutRls(async (tx) => {
      const existing = await tx.blogPost.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException(`Blog post with ID ${id} not found`);

      const data: Record<string, unknown> = {};
      if (dto.title !== undefined) data.title = dto.title;
      if (dto.slug !== undefined) data.slug = dto.slug;
      if (dto.content !== undefined) data.content = dto.content;
      if (dto.excerpt !== undefined) data.excerpt = dto.excerpt;
      if (dto.category !== undefined) data.category = dto.category;
      if (dto.image_url !== undefined) data.image_url = dto.image_url;
      if (dto.author_name !== undefined) data.author_name = dto.author_name;
      if (dto.published !== undefined) data.published = dto.published;
      if (dto.featured !== undefined) data.featured = dto.featured;

      const post = await tx.blogPost.update({ where: { id }, data });
      return { data: post };
    });
  }

  /** Admin: delete */
  async delete(id: string) {
    return this.prisma.runWithoutRls(async (tx) => {
      const existing = await tx.blogPost.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException(`Blog post with ID ${id} not found`);
      await tx.blogPost.delete({ where: { id } });
      return { success: true };
    });
  }
}
