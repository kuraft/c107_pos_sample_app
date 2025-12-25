'use client';
import { useState } from 'react';
import { api, ReaderInfo } from '@/lib/api';
import { Select } from '@/components/shared/Select';
import { Button } from '@/components/shared/Button';

interface ReaderListProps {
  value: string;
  onChange: (value: string) => void;
  onStatusChange?: (status: string) => void;
}

export function ReaderList({ value, onChange, onStatusChange }: ReaderListProps) {
  const [readers, setReaders] = useState<ReaderInfo[]>([]);

  const handleReaderRefresh = async () => {
    onStatusChange?.('Reader読み込み中...');
    try {
      const result = await api.getReaders();
      setReaders(result.readers || []);
      onStatusChange?.(`Reader読み込み完了: ${result.readers?.length || 0}台`);
    } catch (error) {
      console.error('Reader読み込みエラー:', error);
      onStatusChange?.('Reader読み込みに失敗しました');
    }
  };

  return (
    <div className='flex gap-2.5 items-center'>
      <Button onClick={handleReaderRefresh}>Reader読み込み</Button>
      <Select
        value={value}
        onChange={onChange}
        options={readers.map((r) => ({
          value: r.id,
          label: `${r.label} (${r.status})`,
        }))}
        placeholder='Readerを選択'
      />
    </div>
  );
}