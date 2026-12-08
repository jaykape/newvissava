import type { ReactNode } from "react";
import type { ApiState } from "../hooks/useApi";

type Props<T> = {
  state: ApiState<T>;
  children: (data: T) => ReactNode;
};

// Shows loading or an error; once data is here, calls children(data).
export default function AsyncView<T>({ state, children }: Props<T>) {
  if (state.error) {
    return (
      <div className="state error">
        โหลดข้อมูลไม่สำเร็จ ({state.error}) <button onClick={state.reload}>ลองใหม่</button>
      </div>
    );
  }
  if (state.data === null) return <div className="state">กำลังโหลด...</div>;
  return <>{children(state.data)}</>;
}
