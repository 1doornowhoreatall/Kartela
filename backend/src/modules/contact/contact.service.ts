import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateContactMessageDto } from './dto/create-contact-message.dto.js';

const STATUSES = ['NEW', 'READ', 'ARCHIVED'] as const;

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateContactMessageDto) {
    const message = await this.prisma.runWithoutRls((tx) =>
      tx.contactMessage.create({
        data: {
          first_name: dto.first_name.trim(),
          last_name: dto.last_name.trim(),
          email: dto.email.trim().toLowerCase(),
          organization: dto.organization?.trim() || null,
          inquiry_type: dto.inquiry_type || 'general',
          message: dto.message.trim(),
        },
        select: { id: true, created_at: true },
      }),
    );

    this.logger.log(`Contact message received: ${message.id}`);
    return { received: true, id: message.id };
  }

  async findAll(status?: string) {
    const where = status && (STATUSES as readonly string[]).includes(status) ? { status } : {};
    const [data, counts] = await this.prisma.runWithoutRls(async (tx) => {
      const [rows, newCount, readCount, archivedCount] = await Promise.all([
        tx.contactMessage.findMany({ where, orderBy: { created_at: 'desc' }, take: 200 }),
        tx.contactMessage.count({ where: { status: 'NEW' } }),
        tx.contactMessage.count({ where: { status: 'READ' } }),
        tx.contactMessage.count({ where: { status: 'ARCHIVED' } }),
      ]);
      return [rows, { NEW: newCount, READ: readCount, ARCHIVED: archivedCount }] as const;
    });

    return {
      data,
      counts: { ...counts, total: counts.NEW + counts.READ + counts.ARCHIVED },
    };
  }

  async markRead(id: string) {
    const existing = await this.prisma.runWithoutRls((tx) =>
      tx.contactMessage.findUnique({ where: { id } }),
    );
    if (!existing) throw new NotFoundException('Contact message not found');

    return this.prisma.runWithoutRls((tx) =>
      tx.contactMessage.update({
        where: { id },
        data: {
          status: existing.status === 'ARCHIVED' ? 'ARCHIVED' : 'READ',
          read_at: existing.read_at ?? new Date(),
        },
      }),
    );
  }

  async archive(id: string) {
    const existing = await this.prisma.runWithoutRls((tx) =>
      tx.contactMessage.findUnique({ where: { id } }),
    );
    if (!existing) throw new NotFoundException('Contact message not found');

    return this.prisma.runWithoutRls((tx) =>
      tx.contactMessage.update({
        where: { id },
        data: { status: 'ARCHIVED', read_at: existing.read_at ?? new Date() },
      }),
    );
  }
}
