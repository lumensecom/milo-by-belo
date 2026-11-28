import type { Metadata, Viewport } from "next";
import { MiloEnBelo } from "@/components/belo-app/MiloEnBelo";

export const metadata: Metadata = {
  title: "Milo en la app de belo",
  description: "Así se vería Milo dentro de la app de belo: el plan de cada pago, el costo frente a la TRM y el recibo explicado. Demo con pago simulado.",
};

export const viewport: Viewport = { themeColor: "#F8F8F8" };

export default function Page() {
  return <MiloEnBelo />;
}
