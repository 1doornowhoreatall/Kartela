import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateBlogPostDto } from './dto/create-blog-post.dto.js';
import { UpdateBlogPostDto } from './dto/update-blog-post.dto.js';

@Injectable()
export class BlogService {
  private readonly logger = new Logger(BlogService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Auto-generate a URL-safe slug from a title.
   */
  private slugify(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Public: list published blog posts (optionally filtered by published=true).
   */
  async findAll(publishedOnly: boolean = true) {
    const where = publishedOnly ? { published: true } : {};
    const data = await this.prisma.client.blogPost.findMany({
      where,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        category: true,
        image_url: true,
        featured: true,
        author_name: true,
        published: true,
        created_at: true,
        updated_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
    return { data };
  }

  /**
   * Admin: list all blog posts (including unpublished).
   */
  async findAllAdmin() {
    const data = await this.prisma.client.blogPost.findMany({
      orderBy: { created_at: 'desc' },
    });
    return {
      data,
      meta: { total: data.length },
    };
  }

  /**
   * Public: find a single published post by slug.
   */
  async findBySlug(slug: string) {
    const post = await this.prisma.client.blogPost.findUnique({
      where: { slug },
    });

    if (!post || !post.published) {
      throw new NotFoundException('Blog post not found');
    }

    return { data: post };
  }

  /**
   * Admin: find a single post by ID (including unpublished).
   */
  async findById(id: string) {
    const post = await this.prisma.client.blogPost.findUnique({
      where: { id },
    });

    if (!post) {
      throw new NotFoundException(`Blog post with ID ${id} not found`);
    }

    return { data: post };
  }

  /**
   * Admin: create a new blog post.
   * If slug is not provided, auto-generates from title.
   */
  async create(dto: CreateBlogPostDto) {
    const slug = dto.slug || this.slugify(dto.title);

    const post = await this.prisma.client.blogPost.create({
      data: {
        title: dto.title,
        slug,
        content: dto.content,
        excerpt: dto.excerpt ?? null,
        category: dto.category ?? null,
        image_url: dto.image_url ?? null,
        author_name: dto.author_name ?? null,
        published: dto.published ?? false,
        featured: dto.featured ?? false,
      },
    });

    return { data: post };
  }

  /**
   * Admin: update an existing blog post.
   * If slug is updated, it must remain unique.
   */
  async update(id: string, dto: UpdateBlogPostDto) {
    const existing = await this.prisma.client.blogPost.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Blog post with ID ${id} not found`);
    }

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

    const post = await this.prisma.client.blogPost.update({
      where: { id },
      data,
    });

    return { data: post };
  }

  /**
   * Admin: delete a blog post by ID.
   */
  async delete(id: string) {
    const existing = await this.prisma.client.blogPost.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Blog post with ID ${id} not found`);
    }

    await this.prisma.client.blogPost.delete({
      where: { id },
    });

    return { success: true };
  }
}
