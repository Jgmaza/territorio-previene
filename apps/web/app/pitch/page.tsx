import { PitchDeck } from "@/components/PitchDeck";

export const metadata = {
  title: "Pitch · Ceiba",
  description: "Diapositivas del pitch 5 minutos — plan de interoperabilidad",
};

/** Diapos horizontales tipo Canva: /pitch */
export default function PitchPage() {
  return <PitchDeck />;
}
