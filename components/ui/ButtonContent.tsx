import { Children, type ReactNode } from "react";

/** Browser translation replaces bare text nodes. Keep labels in stable elements
 * so changing text or adding an adjacent icon cannot break reconciliation. */
export default function ButtonContent({ children }: { children: ReactNode }) {
  return <>{Children.map(children, child =>
    typeof child === "string" || typeof child === "number" ? <span>{child}</span> : child
  )}</>;
}
