'use client';
import { POSClient } from '@/components/POSClient';
import { ProductGrid } from '@/components/ProductGrid';
import { useCart } from '@/hooks/useCart';

export default function POSPage() {
  const { items, addItem, removeItem, total, clearCart } = useCart();
  
  return (
    <POSClient 
      items={items}
      total={total}
      onRemoveItem={removeItem}
      onClearCart={clearCart}
    >
      <ProductGrid onAddItem={addItem} />
    </POSClient>
  );
}
