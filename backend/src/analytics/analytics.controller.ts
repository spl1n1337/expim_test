import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { Public } from '../auth/public.decorator';

@Controller('api')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Public()
  @Get('health')
  health() {
    return { ok: true, service: 'expim-analytics' };
  }

  @Get('receipts')
  receipts() {
    return this.analytics.getReceipts();
  }

  @Get('sales')
  sales(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('marketplace') marketplace?: string,
  ) {
    return this.analytics.getSales({ from, to, marketplace });
  }

  @Get('inventory')
  inventory() {
    return this.analytics.getInventory();
  }

  @Get('summary')
  summary(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('marketplace') marketplace?: string,
  ) {
    return this.analytics.getSummary({ from, to, marketplace });
  }

  @Get('by-product')
  byProduct(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('marketplace') marketplace?: string,
  ) {
    return this.analytics.getByProduct({ from, to, marketplace });
  }

  @Get('by-marketplace')
  byMarketplace(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('marketplace') marketplace?: string,
  ) {
    return this.analytics.getByMarketplace({ from, to, marketplace });
  }

  @Get('sales/:id/detail')
  saleDetail(@Param('id') id: string) {
    return this.analytics.getSaleDetail(Number(id));
  }

  @Get('products')
  products() {
    return this.analytics.getProducts();
  }

  @Post('products')
  createProduct(@Body() body: { name: string; sku?: string }) {
    return this.analytics.createProduct(body);
  }

  @Get('marketplaces')
  marketplaces() {
    return this.analytics.getMarketplaces();
  }

  @Post('receipts')
  createReceipt(
    @Body()
    body: {
      productId: number;
      date: string;
      quantity: number;
      unitCost: number;
    },
  ) {
    return this.analytics.createReceipt(body);
  }

  @Post('sales')
  createSale(
    @Body()
    body: {
      productId: number;
      marketplaceId: number;
      date: string;
      quantity: number;
      unitPrice: number;
      commission?: number;
      logistics?: number;
      advertising?: number;
    },
  ) {
    return this.analytics.createSale(body);
  }

  @Post('fifo/recalculate')
  recalculate() {
    return this.analytics.recalculateFifo();
  }

  @Post('sync/demo')
  syncDemo() {
    return this.analytics.syncMarketplaceDemo();
  }
}
