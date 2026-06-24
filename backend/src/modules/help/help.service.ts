import { Injectable, Logger, NotFoundException, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateHelpArticleDto } from './dto/create-help-article.dto.js';
import { UpdateHelpArticleDto } from './dto/update-help-article.dto.js';

@Injectable()
export class HelpService {
  private readonly logger = new Logger(HelpService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Public: returns published articles grouped by category,
   * ordered by order_index ascending within each category.
   */
  async findAll() {
    try {
      const articles = await this.prisma.client.helpArticle.findMany({
        where: { published: true },
        orderBy: [{ category: 'asc' }, { order_index: 'asc' }],
      });

      // Group by category
      const grouped: Record<string, typeof articles> = {};
      for (const article of articles) {
        if (!grouped[article.category]) {
          grouped[article.category] = [];
        }
        grouped[article.category].push(article);
      }

      return { data: grouped };
    } catch (error) {
      this.logger.error('Failed to fetch help articles', error);
      throw new HttpException('Failed to retrieve help articles', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Admin: returns all articles, with metadata.
   */
  async findAllAdmin() {
    try {
      const [data, total] = await Promise.all([
        this.prisma.client.helpArticle.findMany({
          orderBy: [{ category: 'asc' }, { order_index: 'asc' }],
        }),
        this.prisma.client.helpArticle.count(),
      ]);

      return { data, meta: { total } };
    } catch (error) {
      this.logger.error('Failed to fetch help articles (admin)', error);
      throw new HttpException('Failed to retrieve help articles', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Public: find a single published article by slug.
   */
  async findBySlug(slug: string) {
    try {
      const article = await this.prisma.client.helpArticle.findUnique({
        where: { slug },
      });

      if (!article || !article.published) {
        throw new NotFoundException(`Help article with slug "${slug}" not found`);
      }

      return { data: article };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to fetch help article by slug: ${slug}`, error);
      throw new HttpException('Failed to retrieve help article', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Admin: find by ID.
   */
  async findById(id: string) {
    try {
      const article = await this.prisma.client.helpArticle.findUnique({
        where: { id },
      });

      if (!article) {
        throw new NotFoundException(`Help article with ID "${id}" not found`);
      }

      return { data: article };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to fetch help article by id: ${id}`, error);
      throw new HttpException('Failed to retrieve help article', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Generate a URL-safe slug from a title.
   */
  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Admin: create a new help article.
   * If slug is empty, auto-generate from title.
   */
  async create(dto: CreateHelpArticleDto) {
    try {
      const slug = dto.slug || this.generateSlug(dto.title);

      const article = await this.prisma.client.helpArticle.create({
        data: {
          title: dto.title,
          slug,
          content: dto.content,
          category: dto.category,
          excerpt: dto.excerpt ?? null,
          icon: dto.icon ?? null,
          order_index: dto.order_index ?? 0,
          published: false,
        },
      });

      this.logger.log(`Help article created: ${article.id}`);
      return { data: article };
    } catch (error) {
      this.logger.error('Failed to create help article', error);
      throw new HttpException('Failed to create help article', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Admin: update a help article.
   */
  async update(id: string, dto: UpdateHelpArticleDto) {
    try {
      const existing = await this.prisma.client.helpArticle.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException(`Help article with ID "${id}" not found`);
      }

      // Auto-generate slug from title if slug not explicitly provided but title changed
      let slug = dto.slug;
      if (!slug && dto.title) {
        slug = this.generateSlug(dto.title);
      }

      const article = await this.prisma.client.helpArticle.update({
        where: { id },
        data: {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(slug !== undefined && { slug }),
          ...(dto.content !== undefined && { content: dto.content }),
          ...(dto.category !== undefined && { category: dto.category }),
          ...(dto.excerpt !== undefined && { excerpt: dto.excerpt }),
          ...(dto.icon !== undefined && { icon: dto.icon }),
          ...(dto.order_index !== undefined && { order_index: dto.order_index }),
          ...(dto.published !== undefined && { published: dto.published }),
        },
      });

      this.logger.log(`Help article updated: ${article.id}`);
      return { data: article };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update help article ${id}`, error);
      throw new HttpException('Failed to update help article', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Admin: delete a help article.
   */
  async delete(id: string) {
    try {
      const existing = await this.prisma.client.helpArticle.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException(`Help article with ID "${id}" not found`);
      }

      await this.prisma.client.helpArticle.delete({
        where: { id },
      });

      this.logger.log(`Help article deleted: ${id}`);
      return { data: { id } };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to delete help article ${id}`, error);
      throw new HttpException('Failed to delete help article', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
