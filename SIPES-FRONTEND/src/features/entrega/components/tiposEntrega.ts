export interface MensajeEntrega {
  texto: string;
  error: boolean;
}

export type PagoEnvio = "" | "DESTINATARIO" | "SUBLITEX" | "PAGADO";
