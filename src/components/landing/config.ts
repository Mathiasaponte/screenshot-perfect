// Owner-confirmed commercial WhatsApp number in international digits-only format.
export const salesContactUrl: string | null = "https://wa.me/525554358319";

export const commercialPrices = { founders: 249, regular: 299, foundersCustomers: 10 } as const;
const contactMessages = {
  information: "Hola, me gustaría recibir información sobre las placas NOMAA para mi negocio.",
  purchase: "Hola, quiero comprar una placa NOMAA para mi negocio.",
  founders: "Hola, me interesa la oferta de fundadores de NOMAA de $249 MXN por placa.",
  how: "Hola, quisiera saber cómo funciona una placa NOMAA con NFC y QR.",
  change: "Hola, tengo una placa NOMAA y quiero solicitar un cambio de destino.",
} as const;
export function commercialContactUrl(context: keyof typeof contactMessages = "information") {
  return salesContactUrl
    ? `${salesContactUrl}?text=${encodeURIComponent(contactMessages[context])}`
    : null;
}
