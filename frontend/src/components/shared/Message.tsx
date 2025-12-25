interface MessageProps {
  message: string;
}

export function Message({ message }: MessageProps) {
  if (!message) return null;
  
  return (
    <div className='mt-5 p-4 bg-blue-50 dark:bg-blue-900/30 rounded'>
      {message}
    </div>
  );
}
