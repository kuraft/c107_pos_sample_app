const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

import { Product } from './products';

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface PaymentResponse {
  payment_intent_id: string;
  status: string;
}

export interface StatusResponse {
  status: string;
  amount: number;
}

export interface ReaderInfo {
  id: string;
  label: string;
  status: string;
}

export interface ReadersResponse {
  readers: ReaderInfo[];
}

export interface CancelResponse {
  error?: string;
}

export interface RefundResponse {
  refund_id?: string;
  status?: string;
  error?: string;
}

export const api = {
  // 決済作成
  createPayment: async (
    amount: number,
    readerId?: string
  ): Promise<PaymentResponse> => {
    const response = await fetch(`${API_BASE_URL}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, reader_id: readerId }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  },

  // 決済状況確認
  getPaymentStatus: async (
    paymentIntentId: string
  ): Promise<StatusResponse> => {
    const params = new URLSearchParams({ payment_intent_id: paymentIntentId });
    const response = await fetch(`${API_BASE_URL}/payments/status?${params}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  },

  // 決済キャンセル
  cancelPayment: async (readerId: string): Promise<CancelResponse> => {
    const response = await fetch(`${API_BASE_URL}/payments/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reader_id: readerId }),
    });
    const data = await response.json();
    if (data.error) {
      throw new Error(data.error);
    }
    return data;
  },

  // 返金処理
  refundPayment: async (
    paymentIntentId: string,
    amount: number
  ): Promise<RefundResponse> => {
    const response = await fetch(`${API_BASE_URL}/payments/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payment_intent_id: paymentIntentId, amount }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  },

  // Reader一覧取得
  getReaders: async (): Promise<ReadersResponse> => {
    const response = await fetch(`${API_BASE_URL}/readers`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  },
};
