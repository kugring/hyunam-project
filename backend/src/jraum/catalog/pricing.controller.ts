import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { parseIdString } from '@/common/http';

import {
  PricingQuoteBodyDto,
  PricingQuoteResponseDto,
} from './dto/promotions.dto';
import {
  type PricingQuote,
  PricingQuoteService,
} from './pricing-quote.service';

@ApiTags('jraum-pricing')
@Controller('jraum/pricing')
export class PricingController {
  constructor(private readonly pricingQuoteService: PricingQuoteService) {}

  @Post('quote')
  @HttpCode(200)
  @ApiOperation({ summary: '장바구니 서버 계산' })
  @ApiOkResponse({ type: PricingQuoteResponseDto })
  async quote(@Body() body: PricingQuoteBodyDto): Promise<PricingQuoteResponseDto> {
    const quote = await this.pricingQuoteService.quote({
      paymentMethod: body.payment_method,
      cafeAccountId:
        body.cafe_account_id === undefined || body.cafe_account_id === null
          ? undefined
          : parseIdString(body.cafe_account_id, 'cafe_account_id'),
      items: body.items.map((item) => ({
        clientLineId: item.client_line_key,
        menuId: parseIdString(item.menu_id, 'menu_id'),
        quantity: item.quantity,
        optionIds: item.option_ids.map((id) => parseIdString(id, 'option_ids')),
      })),
    });
    return toQuoteResponse(quote);
  }
}

function toQuoteResponse(quote: PricingQuote): PricingQuoteResponseDto {
  return {
    quoted_at: quote.quotedAt.toISOString(),
    week_start: quote.weekStart.toISOString(),
    payment_method: quote.paymentMethod,
    cafe_account_id: quote.cafeAccountId?.toString() ?? null,
    lines: quote.lines.map((line) => ({
      client_line_key: line.clientLineId,

      menu_id: line.menuId.toString(),
      menu_name: line.menuName,
      category_id: line.categoryId.toString(),
      category_name: line.categoryName,
      base_unit_price: line.baseUnitPrice.toString(),
      options: line.options.map((option) => ({
        option_id: option.optionId.toString(),
        option_group_id: option.optionGroupId.toString(),
        option_group_name: option.optionGroupName,
        option_name: option.optionName,
        additional_price: option.additionalPrice.toString(),
      })),
      unit_price: line.unitPrice.toString(),
      quantity: line.quantity,
      gross_amount: line.grossAmount.toString(),
      discount_amount: line.discountAmount.toString(),
      net_amount: line.netAmount.toString(),
    })),
    subtotal_amount: quote.subtotalAmount.toString(),
    discount_amount: quote.discountAmount.toString(),
    total_amount: quote.totalAmount.toString(),
    applied_promotions: quote.appliedPromotions.map((promo) => ({
      promotion_id: promo.promotionId.toString(),
      promotion_name: promo.promotionName,
      promotion_type: promo.promotionType,
      amount: promo.amount.toString(),
      line_discounts: promo.lineDiscounts.map((discount) => ({
        client_line_key: discount.lineId,
        amount: discount.amount.toString(),
      })),
      combinability: promo.conditionSummary.combinability,
      priority: promo.conditionSummary.priority,
    })),
  };
}
