'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useAnalytics } from '@/components/analytics-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function ProductPicker({
  value,
  onChange,
}: {
  value: number
  onChange: (productId: number) => void
}) {
  const { products, addProduct } = useAnalytics()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  const handleCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setSaving(true)
    try {
      const product = await addProduct(trimmed)
      onChange(product.id)
      setName('')
      setCreating(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label>Товар</Label>
        {!creating && (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            onClick={() => setCreating(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Новый товар
          </button>
        )}
      </div>

      {creating ? (
        <div className="flex gap-2">
          <Input
            autoFocus
            placeholder="Название товара"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleCreate()
              }
              if (e.key === 'Escape') {
                setCreating(false)
                setName('')
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            className="shrink-0"
            disabled={saving || !name.trim()}
            onClick={() => void handleCreate()}
          >
            {saving ? '…' : 'Добавить'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="shrink-0"
            onClick={() => {
              setCreating(false)
              setName('')
            }}
          >
            Отмена
          </Button>
        </div>
      ) : (
        <Select
          value={value ? String(value) : ''}
          onValueChange={(v) => onChange(Number(v))}
        >
          <SelectTrigger>
            <SelectValue placeholder="Товар" />
          </SelectTrigger>
          <SelectContent>
            {products.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}
