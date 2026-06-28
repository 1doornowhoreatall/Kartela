import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PaymentPlanService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, data: {
    invoice_id: string;
    installments: number;
  }, userId?: string) {
    const invoice = await this.prisma.client.invoice.findUnique({
      where: { id: data.invoice_id },
    });
    if (!invoice || invoice.tenant_id !== tenantId) {
      throw new NotFoundException('Fatura nuk u gjet');
    }

    if (invoice.status !== 'ISSUED') {
      throw new BadRequestException('Fatura duhet të jetë e lëshuar për të krijuar plan pagese');
    }

    const totalAmount = Number(invoice.grand_total);
    const installmentAmount = Math.ceil(totalAmount / data.installments * 100) / 100;

    // Create payment plan
    const plan = await this.prisma.client.invoicePaymentPlan.create({
      data: {
        tenant_id: tenantId,
        invoice_id: data.invoice_id,
        total_amount: invoice.grand_total,
        installments: data.installments,
        installment_amount: installmentAmount,
        next_due_date: invoice.payment_due_date,
        created_by: userId,
      },
    });

    // Create installment schedule
    const installments = [];
    for (let i = 0; i < data.installments; i++) {
      const dueDate = new Date(invoice.payment_due_date);
      dueDate.setDate(dueDate.getDate() + (i * 30)); // 30 days between installments
      
      const amount = i === data.installments - 1 
        ? totalAmount - (installmentAmount * (data.installments - 1)) // Last installment gets remainder
        : installmentAmount;

      installments.push({
        payment_plan_id: plan.id,
        installment_number: i + 1,
        amount,
        due_date: dueDate,
        status: 'PENDING',
      });
    }

    await this.prisma.client.paymentPlanInstallment.createMany({ data: installments });

    return this.findOne(tenantId, plan.id);
  }

  async recordPayment(tenantId: string, planId: string, installmentId: string) {
    const installment = await this.prisma.client.paymentPlanInstallment.findUnique({
      where: { id: installmentId },
    });
    if (!installment) throw new NotFoundException('Këstit nuk u gjet');

    await this.prisma.client.paymentPlanInstallment.update({
      where: { id: installmentId },
      data: { status: 'PAID', paid_at: new Date() },
    });

    const plan = await this.prisma.client.invoicePaymentPlan.findUnique({
      where: { id: planId },
      include: { payments: true },
    });

    const paidCount = plan!.payments.filter(p => p.status === 'PAID').length;
    const allPaid = paidCount === plan!.installments;

    await this.prisma.client.invoicePaymentPlan.update({
      where: { id: planId },
      data: {
        paid_installments: paidCount,
        status: allPaid ? 'COMPLETED' : 'ACTIVE',
        next_due_date: allPaid ? undefined : plan!.payments.find(p => p.status === 'PENDING')?.due_date,
      },
    });

    return this.findOne(tenantId, planId);
  }

  async findOne(tenantId: string, id: string) {
    const plan = await this.prisma.client.invoicePaymentPlan.findUnique({
      where: { id },
      include: {
        invoice: { include: { patient: true } },
        payments: { orderBy: { installment_number: 'asc' } },
      },
    });
    if (!plan || plan.tenant_id !== tenantId) {
      throw new NotFoundException('Plani i pagesës nuk u gjet');
    }
    return plan;
  }

  async findByInvoice(tenantId: string, invoiceId: string) {
    return this.prisma.client.invoicePaymentPlan.findUnique({
      where: { invoice_id: invoiceId },
      include: { payments: { orderBy: { installment_number: 'asc' } } },
    });
  }

  async findOverdue(tenantId: string) {
    const overdueInstallments = await this.prisma.client.paymentPlanInstallment.findMany({
      where: {
        status: 'PENDING',
        due_date: { lt: new Date() },
        payment_plan: { tenant_id: tenantId },
      },
      include: {
        payment_plan: {
          include: { invoice: { include: { patient: true } } },
        },
      },
      orderBy: { due_date: 'asc' },
    });

    // Mark overdue
    for (const inst of overdueInstallments) {
      await this.prisma.client.paymentPlanInstallment.update({
        where: { id: inst.id },
        data: { status: 'OVERDUE' },
      });
    }

    return overdueInstallments;
  }

  async cancel(tenantId: string, id: string) {
    return this.prisma.client.invoicePaymentPlan.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
