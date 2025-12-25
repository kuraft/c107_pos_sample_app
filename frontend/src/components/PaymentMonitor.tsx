'use client';
import { api } from '@/lib/api';
import { useEffect } from 'react';

interface PaymentMonitorProps {
  paymentIntentId: string;
  onStatusChange: (status: string) => void;
  onComplete: () => void;
}

export function PaymentMonitor({
  paymentIntentId,
  onStatusChange,
  onComplete,
}: PaymentMonitorProps) {

  const getStatusMessage = (status: string) => {
    switch (status) {
      case 'requires_payment_method':
        return 'カードをリーダーに接触してください';
      case 'requires_confirmation':
        return '決済確認中...';
      case 'processing':
        return '決済処理中...';
      case 'succeeded':
        return '決済完了しました！';
      case 'canceled':
        return '決済がキャンセルされました';
      case 'payment_failed':
        return '決済に失敗しました';
      default:
        return `決済状況: ${status}`;
    }
  };

  useEffect(() => {
    let polling = true;

    const pollPaymentStatus = async () => {
      if (!polling) return;
      
      try {
        const result = await api.getPaymentStatus(paymentIntentId);
        if (!polling) return;
        
        onStatusChange(getStatusMessage(result.status));

        if (
          result.status === 'succeeded' ||
          result.status === 'canceled' ||
          result.status === 'payment_failed'
        ) {
          polling = false;
          onComplete();
        }
      } catch (error: unknown) {
        if (!polling) return;
        
        console.error('決済状況確認エラー:', error);

        // 404エラーの場合はWebhookを待つ
        if (
          (error instanceof Error && error.message?.includes('404')) ||
          (error instanceof Error && error.message?.includes('HTTP 404'))
        ) {
          onStatusChange('決済処理中...');
          return; // ポーリングを継続
        }

        // その他のエラーの場合は停止
        polling = false;
        onStatusChange('サーバーとの接続に失敗しました');
        onComplete();
      }
    };

    const interval = setInterval(() => {
      if (polling) pollPaymentStatus();
    }, 2000);
    
    pollPaymentStatus(); // 初回実行

    // 30秒タイムアウト
    const timeout = setTimeout(() => {
      polling = false;
      onStatusChange('決済ステータスの取得がタイムアウトしました（30秒）');
      onComplete();
    }, 30000);

    return () => {
      polling = false;
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [paymentIntentId, onStatusChange, onComplete]);

  return null;
}
