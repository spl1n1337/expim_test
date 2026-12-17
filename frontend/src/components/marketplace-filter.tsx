'use client'

import {
  useAnalytics,
  type MarketplaceFilterValue,
} from '@/components/analytics-provider'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function MarketplaceFilter() {
  const { marketplace, setMarketplace } = useAnalytics()

  return (
    <div className="flex flex-col gap-2">
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
        Площадка
      </Label>
      <Select
        value={marketplace}
        onValueChange={(v) => setMarketplace(v as MarketplaceFilterValue)}
      >
        <SelectTrigger className="w-[200px]">
          <SelectValue placeholder="Площадка" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Все площадки</SelectItem>
          <SelectItem value="ozon">Ozon</SelectItem>
          <SelectItem value="wb">Wildberries</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
