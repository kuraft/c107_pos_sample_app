'use client';
import { CartSection } from '@/components/CartSection';
import { PaymentMonitor } from '@/components/PaymentMonitor';
import { ReaderList } from '@/components/ReaderList';
import { Message } from '@/components/shared/Message';
import { api, CartItem } from '@/lib/api';
import React, { useState } from 'react';

interface POSClientProps {
  children: React.ReactNode;
  items: CartItem[];
  total: number;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
}

export function POSClient({
  children,
  items,
  total,
  onRemoveItem,
  onClearCart,
}: POSClientProps) {
  const [status, setStatus] = useState('');
  const [selectedReader, setSelectedReader] = useState('');
  const [currentPaymentId, setCurrentPaymentId] = useState<string | null>(null);
  const [paymentCompleted, setPaymentCompleted] = useState(false);

  const handlePayment = async () => {
    if (total === 0) return;
    if (!selectedReader) {
      setStatus('エラー: リーダーを選択してください');
      return;
    }
    setStatus('決済処理中...');
    try {
      const result = await api.createPayment(
        total,
        selectedReader || undefined
      );
      setCurrentPaymentId(result.payment_intent_id);
      setStatus(`決済作成完了: ${result.payment_intent_id} (${result.status})`);
    } catch (error) {
      console.error('決済エラー:', error);
      setStatus('決済エラー: 処理に失敗しました');
    }
  };

  const onPaymentStatusChange = (statusMessage: string) => {
    setStatus(statusMessage);
  };

  const onPaymentComplete = () => {
    onClearCart();
    setPaymentCompleted(true);
    setCurrentPaymentId(null);
    setTimeout(() => setPaymentCompleted(false), 3000); // 3秒後にリセット
  };

  const handleCancelPayment = async () => {
    if (!selectedReader) return;

    try {
      await api.cancelPayment(selectedReader);
      setStatus('決済をキャンセルしました');
      setCurrentPaymentId(null);
    } catch (error: unknown) {
      console.error('キャンセルエラー:', error);
      setStatus(`キャンセルに失敗しました: ${error instanceof Error ? error.message : ''}`);
    }
  };

  return (
    <div className='p-5 font-sans'>
      <h1 className='text-2xl font-bold mb-5'>Stripe Sample POS</h1>

      <div className='mb-5'>
        <ReaderList
          value={selectedReader}
          onChange={setSelectedReader}
          onStatusChange={setStatus}
        />
      </div>

      {currentPaymentId && (
        <PaymentMonitor
          paymentIntentId={currentPaymentId}
          onStatusChange={onPaymentStatusChange}
          onComplete={onPaymentComplete}
        />
      )}

      <div className='flex gap-5'>
        {children}

        <CartSection
          items={items}
          total={total}
          onRemoveItem={onRemoveItem}
          onPayment={handlePayment}
          onCancelPayment={handleCancelPayment}
          currentPaymentId={currentPaymentId}
        />
      </div>

      <Message message={status} />
    </div>
  );
}
