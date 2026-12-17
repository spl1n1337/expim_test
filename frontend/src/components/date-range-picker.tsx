'use client'

import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarIcon, X } from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useAnalytics } from '@/components/analytics-provider'
import { cn } from '@/lib/utils'

function toIso(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function DateRangePicker() {
  const { from, to, setFrom, setTo, clearPeriod } = useAnalytics()
  const hasPeriod = Boolean(from || to)

  const date: DateRange | undefined = {
    from: from ? parseISO(from) : undefined,
    to: to ? parseISO(to) : undefined,
  }

  return (
    <div className="flex flex-col gap-2">
      <Label
        htmlFor="date-picker-range"
        className="text-[11px] uppercase tracking-wide text-muted-foreground"
      >
        Период
      </Label>
      <div className="relative">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              id="date-picker-range"
              variant="outline"
              className={cn(
                'h-9 w-[280px] justify-start px-2.5 font-normal',
                hasPeriod && 'pr-9',
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
              {date?.from ? (
                date.to ? (
                  <>
                    {format(date.from, 'd MMM yyyy', { locale: ru })} —{' '}
                    {format(date.to, 'd MMM yyyy', { locale: ru })}
                  </>
                ) : (
                  format(date.from, 'd MMM yyyy', { locale: ru })
                )
              ) : (
                <span className="text-muted-foreground">За весь период</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              mode="range"
              defaultMonth={date?.from}
              selected={date}
              onSelect={(range) => {
                if (range?.from) setFrom(toIso(range.from))
                else setFrom('')
                if (range?.to) setTo(toIso(range.to))
                else if (range?.from) setTo(toIso(range.from))
                else setTo('')
              }}
              numberOfMonths={2}
              locale={ru}
            />
          </PopoverContent>
        </Popover>

        {hasPeriod && (
          <button
            type="button"
            aria-label="Сбросить период"
            className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              clearPeriod()
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
