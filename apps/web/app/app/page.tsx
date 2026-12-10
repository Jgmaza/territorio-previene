import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "App de Territorio Previene",
  description: "Mapa de zonas para familias, monitoreo del plan y visitas de campo.",
};

export default function App() {
  return <AppShell />;
}
