import { useContext } from "react";
import { LoaderContext } from "@/context/LoaderContext";

export function useLoader() {
  const context = useContext(LoaderContext);
  if (!context) {
    throw new Error("useLoader must be used inside LoaderProvider");
  }
  return context;
}
