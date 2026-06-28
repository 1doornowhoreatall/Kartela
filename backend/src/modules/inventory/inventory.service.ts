import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InventoryMovementType } from '@prisma/client';

export interface CategoryDto {
  name: string;
  color?: string;
  sort_order?: number;
}

export interface ItemListParams {
  categoryId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Categories ────────────────────────────────────────────────────────────

  async getCategories(tenantId: string) {
    return this.prisma.client.inventoryCategory.findMany({
      where: { tenant_id: tenantId },
      orderBy: { sort_order: 'asc' },
    });
  }

  async createCategory(tenantId: string, dto: CategoryDto) {
    return this.prisma.client.inventoryCategory.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        color: dto.color ?? '#64748b',
        sort_order: dto.sort_order ?? 0,
      },
    });
  }

  async updateCategory(tenantId: string, id: string, dto: Partial<CategoryDto>) {
    const cat = await this.prisma.client.inventoryCategory.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!cat) throw new NotFoundException(`Category with ID ${id} not found`);

    return this.prisma.client.inventoryCategory.update({
      where: { id },
      data: {
        name: dto.name ?? cat.name,
        color: dto.color ?? cat.color,
        sort_order: dto.sort_order ?? cat.sort_order,
      },
    });
  }

  async deleteCategory(tenantId: string, id: string) {
    const cat = await this.prisma.client.inventoryCategory.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!cat) throw new NotFoundException(`Category with ID ${id} not found`);

    await this.prisma.client.inventoryCategory.delete({ where: { id } });
    return { success: true };
  }

  // ─── Items ─────────────────────────────────────────────────────────────────

  async getItems(tenantId: string, params?: ItemListParams) {
    const page = params?.page || 1;
    const limit = params?.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {
      tenant_id: tenantId,
      is_active: true,
    };

    if (params?.categoryId) {
      where.category_id = params.categoryId;
    }

    if (params?.search) {
      where.name = { contains: params.search, mode: 'insensitive' };
    }

    const [data, total] = await Promise.all([
      this.prisma.client.inventoryItem.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, color: true } },
        },
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.client.inventoryItem.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getItem(tenantId: string, id: string) {
    const item = await this.prisma.client.inventoryItem.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        category: { select: { id: true, name: true, color: true } },
        movements: {
          include: {
            user: { select: { first_name: true, last_name: true } },
          },
          orderBy: { created_at: 'desc' },
          take: 20,
        },
      },
    });

    if (!item) throw new NotFoundException(`Inventory item with ID ${id} not found`);
    return item;
  }

  async createItem(tenantId: string, dto: any) {
    return this.prisma.client.inventoryItem.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        category_id: dto.categoryId || null,
        sku: dto.sku || null,
        description: dto.description || null,
        unit: dto.unit || 'unit',
        cost_price: dto.costPrice ?? 0,
        sell_price: dto.sellPrice ?? 0,
        quantity: dto.quantity ?? 0,
        min_stock: dto.minStock ?? 0,
        expiry_date: dto.expiryDate ? new Date(dto.expiryDate) : null,
        supplier: dto.supplier || null,
      },
    });
  }

  async updateItem(tenantId: string, id: string, dto: any) {
    const item = await this.prisma.client.inventoryItem.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!item) throw new NotFoundException(`Inventory item with ID ${id} not found`);

    return this.prisma.client.inventoryItem.update({
      where: { id },
      data: {
        name: dto.name ?? item.name,
        category_id: dto.categoryId !== undefined ? (dto.categoryId || null) : item.category_id,
        sku: dto.sku !== undefined ? (dto.sku || null) : item.sku,
        description: dto.description !== undefined ? (dto.description || null) : item.description,
        unit: dto.unit ?? item.unit,
        cost_price: dto.costPrice !== undefined ? dto.costPrice : item.cost_price,
        sell_price: dto.sellPrice !== undefined ? dto.sellPrice : item.sell_price,
        quantity: dto.quantity !== undefined ? dto.quantity : item.quantity,
        min_stock: dto.minStock !== undefined ? dto.minStock : item.min_stock,
        expiry_date: dto.expiryDate !== undefined ? (dto.expiryDate ? new Date(dto.expiryDate) : null) : item.expiry_date,
        supplier: dto.supplier !== undefined ? (dto.supplier || null) : item.supplier,
      },
    });
  }

  async deleteItem(tenantId: string, id: string) {
    const item = await this.prisma.client.inventoryItem.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!item) throw new NotFoundException(`Inventory item with ID ${id} not found`);

    await this.prisma.client.inventoryItem.update({
      where: { id },
      data: { is_active: false },
    });
    return { success: true };
  }

  // ─── Movements ─────────────────────────────────────────────────────────────

  async recordMovement(tenantId: string, userId: string, itemId: string, dto: any) {
    const item = await this.prisma.client.inventoryItem.findFirst({
      where: { id: itemId, tenant_id: tenantId },
    });
    if (!item) throw new NotFoundException(`Inventory item with ID ${itemId} not found`);

    // Determine quantity delta based on movement type
    const inTypes: InventoryMovementType[] = ['PURCHASE', 'RETURNED', 'ADJUSTMENT'];
    const isIn = inTypes.includes(dto.type);
    const quantityDelta = isIn ? dto.quantity : -dto.quantity;

    const newQuantity = Math.max(0, item.quantity + quantityDelta);

    // Use the tenant-scoped transaction from TenantContext so RLS session vars are set
    const { TenantContext } = await import('../../common/context/tenant-context.js');
    const ctx = TenantContext.getStore();
    const tx = ctx?.tx ?? this.prisma.client;

    const movement = await tx.inventoryMovement.create({
      data: {
        tenant_id: tenantId,
        item_id: itemId,
        user_id: userId,
        type: dto.type,
        quantity: dto.quantity,
        reason: dto.reason || null,
        reference: dto.reference || null,
        notes: dto.notes || null,
      },
      include: {
        user: { select: { first_name: true, last_name: true } },
        item: { select: { name: true } },
      },
    });

    await tx.inventoryItem.update({
      where: { id: itemId },
      data: { quantity: newQuantity },
    });

    return movement;
  }

  async getMovements(tenantId: string, itemId?: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const where: any = { tenant_id: tenantId };
    if (itemId) where.item_id = itemId;

    const [data, total] = await Promise.all([
      this.prisma.client.inventoryMovement.findMany({
        where,
        include: {
          item: { select: { id: true, name: true, unit: true } },
          user: { select: { id: true, first_name: true, last_name: true } },
        },
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.inventoryMovement.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getLowStock(tenantId: string) {
    const items = await this.prisma.client.inventoryItem.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
      },
      include: {
        category: { select: { id: true, name: true, color: true } },
      },
      orderBy: { quantity: 'asc' },
    });

    // Filter in JS since Prisma doesn't support field-to-field comparisons
    const lowStock = items
      .filter((item) => item.quantity <= item.min_stock)
      .map((item) => ({ ...item, deficit: item.min_stock - item.quantity }));

    return lowStock;
  }
}
