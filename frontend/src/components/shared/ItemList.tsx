import { ReactNode } from 'react';

interface ItemListProps {
  children?: ReactNode;
}

export function ItemList({ children }: ItemListProps) {
  return <>{children}</>;
}

interface ItemProps {
  onClick?: () => void;
  children: ReactNode;
}

export function Item({ onClick, children }: ItemProps) {
  return (
    <div
      onClick={onClick}
      className='p-2.5 my-1.5 border border-gray-300 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded'
    >
      {children}
    </div>
  );
}
