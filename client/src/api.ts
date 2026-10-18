export interface Item {
  id: number
  name: string
  description?: string | null
  createdAt: string
}

export interface CreateItem {
  name: string
  description?: string
}

export async function getItems(): Promise<Item[]> {
  const res = await fetch('/api/items')
  if (!res.ok) throw new Error(`Failed to load items (${res.status})`)
  return res.json()
}

export async function createItem(item: CreateItem): Promise<Item> {
  const res = await fetch('/api/items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  })
  if (!res.ok) throw new Error(`Failed to save item (${res.status})`)
  return res.json()
}

export async function deleteItem(id: number): Promise<void> {
  const res = await fetch(`/api/items/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`Failed to delete item (${res.status})`)
}
