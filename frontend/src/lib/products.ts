export interface Product {
  id: string;
  name: string;
  price: number;
}

export const PRODUCTS: Product[] = [
  { id: '1', name: 'コーヒー', price: 500 },
  { id: '2', name: 'サンドイッチ', price: 800 },
  { id: '3', name: 'ケーキ', price: 600 },
];