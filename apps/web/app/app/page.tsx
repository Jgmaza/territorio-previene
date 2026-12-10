import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Ceiba — App",
  description: "Mapa de zonas para familias, monitoreo del plan y visitas de campo.",
};

export default function App() {
  return <AppShell />;
}
