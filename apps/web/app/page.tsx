import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { cargarDatosLanding } from "@/lib/landingServidor";

export const metadata: Metadata = {
  title: "Ceiba — Raíz firme para prevenir antes de reconstruir",
  description:
    "Plan de prevención del riesgo para Barranquilla: qué casas atender primero, qué revisar en cada visita y qué debe hacer cada familia. Con IA local QVAC.",
};

// La landing se arma en el servidor con los datos del repo y se regenera cada hora.
export const revalidate = 3600;

export default async function Inicio() {
  const datos = await cargarDatosLanding();
  return <Landing datos={datos} />;
}
