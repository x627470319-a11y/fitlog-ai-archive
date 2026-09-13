export function LoadingBlock({ label = "加载中..." }: { label?: string }) {
  return <div className="status-block">{label}</div>;
}

export function ErrorBlock({ message }: { message: string }) {
  return <div className="status-block error">{message}</div>;
}
