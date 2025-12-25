'use client';
import { Card } from '@/components/shared/Card';
import { Item, ItemList } from '@/components/shared/ItemList';
import { Button } from '@/components/shared/Button';
import { CartItem } from '@/lib/api';

interface CartSectionProps {
  items: CartItem[];
  total: number;
  onRemoveItem: (productId: string) => void;
  onPayment: () => void;
  onCancelPayment: () => void;
  currentPaymentId: string | null;
}

export function CartSection({
  items,
  total,
  onRemoveItem,
  onPayment,
  onCancelPayment,
  currentPaymentId
}: CartSectionProps) {
  return (
    <Card className='flex-1'>
      <h2 className='text-xl font-semibold mb-3'>カート</h2>
      <ItemList>
        {items.map((item) => (
          <Item
            key={item.product.id}
            onClick={() => onRemoveItem(item.product.id)}
          >
            {item.product.name} x{item.quantity} - ¥
            {item.product.price * item.quantity}
          </Item>
        ))}
      </ItemList>
      <div className='mt-5 text-xl font-bold'>合計: ¥{total}</div>
      <div className='mt-3 space-y-2'>
        <Button
          onClick={onPayment}
          className='w-full'
          disabled={total === 0 || currentPaymentId !== null}
        >
          決済
        </Button>
        {currentPaymentId && (
          <Button
            onClick={onCancelPayment}
            className='w-full bg-red-500 hover:bg-red-600'
          >
            決済キャンセル
          </Button>
        )}
      </div>
    </Card>
  );
}