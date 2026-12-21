import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateHelpArticleDto } from './dto/create-help-article.dto.js';
import { UpdateHelpArticleDto } from './dto/update-help-article.dto.js';

@Injectable()
export class HelpService {
  private readonly logger = new Logger(HelpService.name);

  constructor(private readonly prisma: PrismaService) {}

  private generateSlug(title: string): string {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  /** Public: published articles grouped by category */
  async findAll() {
    return this.prisma.runWithoutRls(async (tx) => {
      const articles = await tx.helpArticle.findMany({
        where: { published: true },
        orderBy: [{ category: 'asc' }, { order_index: 'asc' }],
      });
      const grouped: Record<string, typeof articles> = {};
      for (const article of articles) {
        if (!grouped[article.category]) grouped[article.category] = [];
        grouped[article.category].push(article);
      }
      return { data: grouped };
    });
  }

  /** Admin: all articles with metadata */
  async findAllAdmin() {
    return this.prisma.runWithoutRls(async (tx) => {
      const [data, total] = await Promise.all([
        tx.helpArticle.findMany({ orderBy: [{ category: 'asc' }, { order_index: 'asc' }] }),
        tx.helpArticle.count(),
      ]);
      return { data, meta: { total } };
    });
  }

  /** Public: single published article by slug */
  async findBySlug(slug: string) {
    return this.prisma.runWithoutRls(async (tx) => {
      const article = await tx.helpArticle.findUnique({ where: { slug } });
      if (!article || !article.published) throw new NotFoundException(`Help article not found`);
      return { data: article };
    });
  }

  /** Admin: find by ID */
  async findById(id: string) {
    return this.prisma.runWithoutRls(async (tx) => {
      const article = await tx.helpArticle.findUnique({ where: { id } });
      if (!article) throw new NotFoundException(`Help article not found`);
      return { data: article };
    });
  }

  /** Admin: create */
  async create(dto: CreateHelpArticleDto) {
    return this.prisma.runWithoutRls(async (tx) => {
      const slug = dto.slug || this.generateSlug(dto.title);
      const article = await tx.helpArticle.create({
        data: {
          title: dto.title, slug, content: dto.content, category: dto.category,
          excerpt: dto.excerpt ?? null, icon: dto.icon ?? null,
          order_index: dto.order_index ?? 0, published: dto.published ?? false,
        },
      });
      return { data: article };
    });
  }

  /** Admin: update */
  async update(id: string, dto: UpdateHelpArticleDto) {
    return this.prisma.runWithoutRls(async (tx) => {
      const existing = await tx.helpArticle.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException(`Help article not found`);

      let slug = dto.slug;
      if (!slug && dto.title) slug = this.generateSlug(dto.title);

      const article = await tx.helpArticle.update({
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
      return { data: article };
    });
  }

  /** Admin: delete */
  async delete(id: string) {
    return this.prisma.runWithoutRls(async (tx) => {
      const existing = await tx.helpArticle.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException(`Help article not found`);
      await tx.helpArticle.delete({ where: { id } });
      return { success: true };
    });
  }
}
