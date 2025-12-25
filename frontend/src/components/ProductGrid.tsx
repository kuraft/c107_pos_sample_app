'use client';
import { Card } from '@/components/shared/Card';
import { Item, ItemList } from '@/components/shared/ItemList';
import { PRODUCTS } from '@/lib/products';

interface ProductGridProps {
  onAddItem: (product: { id: string; name: string; price: number }) => void;
}

export function ProductGrid({ onAddItem }: ProductGridProps) {
  return (
    <Card className='flex-1'>
      <h2 className='text-xl font-semibold mb-3'>商品</h2>
      <ItemList>
        {PRODUCTS.map((p) => (
          <Item key={p.id} onClick={() => onAddItem(p)}>
            {p.name} - ¥{p.price}
          </Item>
        ))}
      </ItemList>
    </Card>
  );
}