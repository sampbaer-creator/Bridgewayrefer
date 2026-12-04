import { createContext, useContext } from "react";

export const Pathname = createContext("/");
export function usePathname() {
  return useContext(Pathname);
}
