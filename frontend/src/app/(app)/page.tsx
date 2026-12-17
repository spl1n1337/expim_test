import { Suspense } from 'react'
import { AnalyticsHome } from '@/components/tabs/analytics-home'

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Загрузка…</div>}>
      <AnalyticsHome />
    </Suspense>
  )
}
